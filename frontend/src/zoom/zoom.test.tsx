import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "../layout/App";
import { NOTHING_CONNECTED, type Command, type ConsoleState } from "../data/source";
import { useZoomLevel } from "./useZoomLevel";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const IPHONE_ZOOM = {
  ...NOTHING_CONNECTED.zoom,
  presets: [1, 2, 4],
  lens: 0.5,
  hfov: 108,
};

function open(url: string, zoom: Partial<ConsoleState["zoom"]> = {}) {
  window.history.replaceState(null, "", url);
  const state: ConsoleState = {
    ...NOTHING_CONNECTED,
    links: { ...NOTHING_CONNECTED.links, backend: "OK", cam: "OK" },
    cam: { fps: 30, name: "iPhone", hfov: 108, source: "camera" },
    zoom: { ...IPHONE_ZOOM, ...zoom },
  };
  const sent: Command[] = [];
  const snapshot = { state, log: [] };
  render(
    <App
      source={{
        getSnapshot: () => snapshot,
        subscribe: () => () => {},
        send: (c) => sent.push(c),
        listClips: async () => [],
      }}
    />,
  );
  return sent;
}

const text = (selector: string) => document.querySelector(selector)?.textContent;
const barLabels = () =>
  [...document.querySelectorAll(".zoom-bar-label")].map((label) => [
    label.textContent,
    label.classList.contains("current"),
  ]);

test("at the base level: tilt ladder, no zoom extras, WFOV", () => {
  open("/");
  expect(document.querySelector(".tilt-ladder")).toBeTruthy();
  expect(document.querySelector(".zoom-bar")).toBeNull();
  expect(document.querySelector(".overview")).toBeNull();
  expect(text(".zoom-row")).toBe("0.5x D-ZOOMWFOV 108.0°");
  expect(text(".feed-hud")).toContain("ZOOM 0.5x DIGITAL");
  expect(text(".feed-hud")).not.toContain("Z HOLD");
});

test("zoomed in the console: the bar replaces the ladder, with the inset and hint", () => {
  open("/", { level: 4, target: 4, base: 4 });
  expect(document.querySelector(".tilt-ladder")).toBeNull();
  expect(barLabels()).toEqual([
    ["0.5x", false],
    ["1x", false],
    ["2x", true],
  ]);
  expect(text(".zoom-row")).toBe("2.0x D-ZOOMNFOV 38.0°");
  expect(text(".feed-hud")).toContain("ZOOM 2.0x DIGITAL");
  expect(text(".overview-title")).toBe("OVERVIEW 0.5x");
  expect(document.querySelector(".overview img")?.getAttribute("src")).toMatch(
    /^\/overview\.mjpg\?t=/,
  );
  // At 4x the rectangle is the middle quarter of the overview.
  const frame = document.querySelector(".overview rect")!;
  expect(["x", "y", "width", "height"].map((a) => Number(frame.getAttribute(a)))).toEqual([
    37.5, 21.09375, 25, 14.0625,
  ]);
  // The heading tape stays.
  expect(document.querySelector(".heading-tape")).toBeTruthy();
  expect(text(".feed-hud .hud-bottom-right")).toBe(
    "OVERVIEW 0.5xZ HOLD / WHEEL STEP / 0 RESETLATENCY CMD→MOVE --",
  );
});

test("the ADS tag shows only while ADS is held", () => {
  open("/", { level: 2, target: 2, base: 1, ads: true });
  expect(text(".zoom-row")).toBe("ADS1.0x D-ZOOMNFOV 69.1°");
  cleanup();
  open("/", { level: 2, target: 2, base: 2 });
  expect(document.querySelector(".ads-tag")).toBeNull();
});

test("the bar's presets are evenly spaced, and the thumb sits at the level", () => {
  open("/", { level: 2, target: 2, base: 2 });
  const ys = [...document.querySelectorAll(".zoom-bar-tick")].map((tick) =>
    Number(tick.getAttribute("d")!.split(" ")[1].split("H")[0]),
  );
  expect(ys).toEqual([302, 178, 54]);
  expect(Number(document.querySelector(".zoom-bar-thumb")!.getAttribute("y"))).toBe(178 - 5);
});

test("focus view at 2x: the bar, the inset and the hint beside the mode badge", () => {
  open("/?view=focus", { level: 4, target: 4, base: 4 });
  expect(document.querySelector(".focus-video .zoom-bar")).toBeTruthy();
  expect(document.querySelector(".focus-video .overview img")).toBeTruthy();
  expect(text(".focus-video .hud-bottom-right")).toBe(
    "OVERVIEW 0.5xZ HOLD / WHEEL STEP / 0 RESETDAY",
  );
  expect(text(".focus-video .zoom-row")).toBe("2.0x D-ZOOMNFOV 38.0°");
});

test("keys: Z holds ADS, + and - step, 0 goes back to the base", () => {
  const sent = open("/");
  fireEvent.keyDown(window, { key: "z" });
  fireEvent.keyDown(window, { key: "z", repeat: true });
  fireEvent.keyUp(window, { key: "z" });
  for (const key of ["+", "=", "-", "_", "0"]) fireEvent.keyDown(window, { key });
  expect(sent).toEqual([
    { type: "ads", on: true },
    { type: "ads", on: false },
    { type: "zoom_step", dir: 1 },
    { type: "zoom_step", dir: 1 },
    { type: "zoom_step", dir: -1 },
    { type: "zoom_step", dir: -1 },
    { type: "zoom", level: 1 },
  ]);
});

test("keys are ignored while typing, and with Cmd (the browser's own zoom)", () => {
  const sent = open("/");
  const input = document.createElement("input");
  document.body.append(input);
  for (const key of ["z", "+", "0"]) fireEvent.keyDown(input, { key });
  fireEvent.keyDown(window, { key: "+", metaKey: true });
  input.remove();
  expect(sent).toEqual([]);
});

test("leaving the window releases a held Z", () => {
  const sent = open("/");
  fireEvent.keyDown(window, { key: "z" });
  fireEvent.blur(window);
  expect(sent).toEqual([
    { type: "ads", on: true },
    { type: "ads", on: false },
  ]);
});

test.each(["/", "/?view=focus"])("%s: right mouse over the feed holds ADS", (url) => {
  const sent = open(url);
  const feed = document.querySelector(".feed, .focus-video")!;
  fireEvent.mouseDown(feed, { button: 2 });
  fireEvent.mouseUp(window, { button: 2 });
  fireEvent.mouseDown(feed, { button: 0 });
  expect(sent).toEqual([
    { type: "ads", on: true },
    { type: "ads", on: false },
  ]);
});

test("the right-click menu is suppressed over the feed only", () => {
  open("/");
  // fireEvent returns false when the page cancelled the event.
  expect(fireEvent.contextMenu(document.querySelector(".feed img")!)).toBe(false);
  expect(fireEvent.contextMenu(document.querySelector(".feed")!)).toBe(false);
  expect(fireEvent.contextMenu(screen.getByText("EVENT LOG"))).toBe(true);
  expect(fireEvent.contextMenu(document.body)).toBe(true);
});

test("the wheel over the feed steps one preset per notch", () => {
  const sent = open("/");
  const feed = document.querySelector(".feed")!;
  fireEvent.wheel(feed, { deltaY: -100 });
  fireEvent.wheel(feed, { deltaY: 100 });
  for (let i = 0; i < 4; i++) fireEvent.wheel(feed, { deltaY: -30 }); // a trackpad
  expect(sent).toEqual([
    { type: "zoom_step", dir: 1 },
    { type: "zoom_step", dir: -1 },
    { type: "zoom_step", dir: 1 },
  ]);
  expect(fireEvent.wheel(feed, { deltaY: 10 })).toBe(false); // the page doesn't scroll
});

test("the drawn level eases to a new target over 150 ms", () => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  const { result, rerender } = renderHook(({ target }) => useZoomLevel(1, target), {
    initialProps: { target: 1 },
  });
  rerender({ target: 2 });
  act(() => vi.advanceTimersByTime(75));
  expect(result.current).toBeGreaterThan(1.5); // ease-out: past half way at half time
  expect(result.current).toBeLessThan(2);
  act(() => vi.advanceTimersByTime(100));
  expect(result.current).toBe(2);
  rerender({ target: 1 });
  act(() => vi.advanceTimersByTime(200));
  expect(result.current).toBe(1);
});
