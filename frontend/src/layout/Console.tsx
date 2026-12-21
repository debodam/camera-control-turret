import { useSyncExternalStore, type MouseEventHandler, type Ref } from "react";
import type { Command, ConsoleEvent, ConsoleState } from "../data/source";
import { Airspace } from "../panels/Airspace";
import { ControlRow } from "../panels/ControlRow";
import { EventLog } from "../panels/EventLog";
import { Feed } from "../panels/Feed";
import { Panorama } from "../panels/Panorama";
import { Rail } from "../panels/Rail";
import { Rf } from "../panels/Rf";
import { TopBar } from "../panels/TopBar";
import { Tracks } from "../panels/Tracks";

const MIN_WIDTH = 1280; // --console-min-w in tokens.css

function onResize(listener: () => void): () => void {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
}

/** Below the minimum width, the zoom that fits the console to the screen. Otherwise 1. */
function getZoom(): number {
  return window.innerWidth < MIN_WIDTH ? document.documentElement.clientWidth / MIN_WIDTH : 1;
}

interface ConsoleProps {
  state: ConsoleState;
  log: readonly ConsoleEvent[];
  showHud: boolean;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  expandRef: Ref<HTMLButtonElement>;
  onExpand: MouseEventHandler;
  send: (command: Command) => void;
  listClips: () => Promise<string[]>;
}

export function Console({
  state,
  log,
  showHud,
  activeTab,
  onSelectTab,
  expandRef,
  onExpand,
  send,
  listClips,
}: ConsoleProps) {
  const zoom = useSyncExternalStore(onResize, getZoom);
  const narrow = zoom < 1;

  return (
    <>
      {narrow && <p className="narrow-notice">Best viewed on a desktop</p>}
      <div
        className={narrow ? "console console-narrow" : "console"}
        style={narrow ? { zoom } : undefined}
      >
        <TopBar state={state} />
        <Rail active={activeTab} onSelect={onSelectTab} />
        <main className="main">
          <Feed
            state={state}
            showHud={showHud}
            expandRef={expandRef}
            onExpand={onExpand}
            send={send}
          />
          <ControlRow state={state} send={send} listClips={listClips} />
          <Panorama />
        </main>
        <aside className="side">
          <Tracks />
          <Rf />
          <Airspace />
          <EventLog log={log} />
        </aside>
      </div>
    </>
  );
}
