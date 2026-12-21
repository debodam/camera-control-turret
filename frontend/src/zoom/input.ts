import { useEffect, type RefObject } from "react";
import type { Command } from "../data/source";

/** Keys do nothing while the operator is typing. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}

/**
 * The zoom command for a key, or null. Z held is ADS. + and - step the presets, 0 goes back
 * to the whole frame. With Cmd, Ctrl or Alt it's the browser's (Cmd + and - zoom the page).
 */
export function zoomKey(event: KeyboardEvent, down: boolean): Command | null {
  if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return null;
  if (event.key.toLowerCase() === "z") {
    if (!down) return { type: "ads", on: false };
    return event.repeat ? null : { type: "ads", on: true };
  }
  if (!down) return null;
  if (event.key === "+" || event.key === "=") return { type: "zoom_step", dir: 1 };
  if (event.key === "-" || event.key === "_") return { type: "zoom_step", dir: -1 };
  if (event.key === "0") return { type: "zoom", level: 1 };
  return null;
}

/** Keyboard zoom anywhere in the console. Losing the window releases a held Z. */
export function useZoomKeys(send: (command: Command) => void): void {
  useEffect(() => {
    let adsHeld = false;
    const onKey = (down: boolean) => (event: KeyboardEvent) => {
      const command = zoomKey(event, down);
      if (!command) return;
      if (command.type === "ads") {
        if (command.on === adsHeld) return;
        adsHeld = command.on;
      }
      send(command);
    };
    const onKeyDown = onKey(true);
    const onKeyUp = onKey(false);
    const onBlur = () => {
      if (adsHeld) send({ type: "ads", on: false });
      adsHeld = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [send]);
}

/** Chrome's wheel delta for one notch of a mouse wheel. A trackpad adds up to it. */
const WHEEL_NOTCH = 100;

/**
 * Zoom with the mouse over the feed: hold the right button for ADS, wheel to step presets.
 * The browser's right-click menu is suppressed here only.
 */
export function useFeedZoomMouse(
  feed: RefObject<HTMLElement | null>,
  send: (command: Command) => void,
): void {
  useEffect(() => {
    const element = feed.current;
    if (!element) return;
    let held = false;
    let wheel = 0;
    const onMenu = (event: MouseEvent) => event.preventDefault();
    const onDown = (event: MouseEvent) => {
      if (event.button !== 2 || held) return;
      held = true;
      send({ type: "ads", on: true });
    };
    const release = () => {
      if (!held) return;
      held = false;
      send({ type: "ads", on: false });
    };
    const onUp = (event: MouseEvent) => {
      if (event.button === 2) release();
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      wheel += event.deltaY;
      if (Math.abs(wheel) < WHEEL_NOTCH) return;
      send({ type: "zoom_step", dir: wheel < 0 ? 1 : -1 });
      wheel = 0;
    };
    element.addEventListener("contextmenu", onMenu);
    element.addEventListener("mousedown", onDown);
    element.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("blur", release);
    return () => {
      release();
      element.removeEventListener("contextmenu", onMenu);
      element.removeEventListener("mousedown", onDown);
      element.removeEventListener("wheel", onWheel);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("blur", release);
    };
  }, [feed, send]);
}
