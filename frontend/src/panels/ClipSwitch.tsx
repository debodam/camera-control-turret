import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "../components/Button";
import type { Command } from "../data/source";

interface ClipSwitchProps {
  clipMode: boolean;
  send: (command: Command) => void;
  listClips: () => Promise<string[]>;
}

/**
 * Live mode: "Test clip" opens a menu of the backend's clips, and picking one plays it.
 * Clip mode: "Back to live" goes straight back to the camera (V2).
 */
export function ClipSwitch({ clipMode, send, listClips }: ClipSwitchProps) {
  // The clips while the menu is open, "loading" while they're on their way.
  const [menu, setMenu] = useState<readonly string[] | "loading" | "closed">("closed");
  const anchor = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const open = Array.isArray(menu);

  const close = (refocus: boolean) => {
    setMenu("closed");
    if (refocus) button.current?.focus();
  };

  // A click outside closes it.
  useEffect(() => {
    if (menu === "closed") return;
    const onPointerDown = (event: PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) setMenu("closed");
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menu]);

  // Opening puts keyboard focus on the first line.
  useEffect(() => {
    if (open) anchor.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
  }, [open]);

  // A switch, from here or another console, closes the menu.
  const [lastClipMode, setLastClipMode] = useState(clipMode);
  if (clipMode !== lastClipMode) {
    setLastClipMode(clipMode);
    setMenu("closed");
  }

  const onClick = () => {
    if (clipMode) return send({ type: "source", mode: "camera" });
    if (menu !== "closed") return setMenu("closed");
    setMenu("loading");
    void listClips().then((clips) => setMenu((now) => (now === "loading" ? clips : now)));
  };

  const pick = (clip: string) => {
    send({ type: "source", mode: "clip", clip });
    close(true);
  };

  // Keys inside the menu never reach the console's shortcuts.
  const onKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    const items = [...(anchor.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (move !== undefined) {
      event.preventDefault();
      items[(at + move + items.length) % items.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      items[event.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (event.key === "Escape") {
      close(true);
    } else if (event.key === "Tab") {
      close(false);
    }
  };

  return (
    <div ref={anchor} className="clip-switch">
      <Button
        ref={button}
        aria-haspopup={clipMode ? undefined : "menu"}
        aria-expanded={clipMode ? undefined : open}
        onClick={onClick}
      >
        {clipMode ? "Back to live" : "Test clip"}
      </Button>
      {open && (
        <div className="clip-menu" role="menu" aria-label="Test clips" onKeyDown={onKeyDown}>
          {menu.length === 0 ? (
            <div className="clip-menu-item mono" role="menuitem" aria-disabled="true" tabIndex={-1}>
              No clips in backend/clips
            </div>
          ) : (
            menu.map((clip) => (
              <button
                key={clip}
                type="button"
                className="clip-menu-item mono"
                role="menuitem"
                tabIndex={-1}
                onClick={() => pick(clip)}
              >
                {clip}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
