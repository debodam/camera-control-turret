import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import type { Command, ConsoleSource } from "../data/source";
import { isTyping, useZoomKeys } from "../zoom/input";
import { Console } from "./Console";
import { FocusView } from "./FocusView";
import { useFocusView } from "./useFocusView";

/** Holds what both views share, so switching between them never reconnects the source. */
export function App({ source }: { source: ConsoleSource }) {
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source]);
  const { state, log } = useSyncExternalStore(subscribe, () => source.getSnapshot());
  const [activeTab, setActiveTab] = useState("LIVE");
  const [showHud, setShowHud] = useState(true);
  const { focused, enter, leave } = useFocusView();
  const send = useCallback((command: Command) => source.send(command), [source]);
  const listClips = useCallback(() => source.listClips(), [source]);
  useZoomKeys(send);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === "f") enter();
      if (event.key === "Escape") leave();
      if (event.key.toLowerCase() === "h" && !event.repeat) setShowHud((shown) => !shown);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enter, leave]);

  // After a switch, put keyboard focus on the button that switches back.
  // A mouse click must not show the focus ring. Pressing the button from the keyboard also
  // fires a click, but with a detail of 0.
  const switchButton = useRef<HTMLButtonElement>(null);
  const byMouse = useRef(false);
  const switchOnClick = (switchView: () => void) => (event: MouseEvent) => {
    byMouse.current = event.detail > 0;
    switchView();
  };
  const lastFocused = useRef(focused);
  useEffect(() => {
    if (lastFocused.current === focused) return;
    lastFocused.current = focused;
    switchButton.current?.focus(byMouse.current ? { focusVisible: false } : undefined);
    byMouse.current = false;
  }, [focused]);

  return focused ? (
    <FocusView
      state={state}
      showHud={showHud}
      backRef={switchButton}
      onBack={switchOnClick(leave)}
      send={send}
    />
  ) : (
    <Console
      state={state}
      log={log}
      showHud={showHud}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      expandRef={switchButton}
      onExpand={switchOnClick(enter)}
      send={send}
      listClips={listClips}
    />
  );
}
