import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import type { ConsoleSource } from "../data/source";
import { Console } from "./Console";
import { FocusView } from "./FocusView";
import { useFocusView } from "./useFocusView";

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}

/** Holds what both views share, so switching between them never reconnects the source. */
export function App({ source }: { source: ConsoleSource }) {
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source]);
  const { state, log } = useSyncExternalStore(subscribe, () => source.getSnapshot());
  const [activeTab, setActiveTab] = useState("LIVE");
  const { focused, enter, leave } = useFocusView();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === "f") enter();
      if (event.key === "Escape") leave();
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
    <FocusView state={state} backRef={switchButton} onBack={switchOnClick(leave)} />
  ) : (
    <Console
      state={state}
      log={log}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      expandRef={switchButton}
      onExpand={switchOnClick(enter)}
    />
  );
}
