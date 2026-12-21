import { useRef, type MouseEventHandler, type Ref } from "react";
import { FeedHud } from "../components/FeedHud";
import { ClipBadge } from "../components/Readouts";
import { Video } from "../components/Video";
import type { Command, ConsoleState } from "../data/source";
import { useFeedZoomMouse } from "../zoom/input";

interface FeedProps {
  state: ConsoleState;
  showHud: boolean;
  expandRef: Ref<HTMLButtonElement>;
  onExpand: MouseEventHandler;
  send: (command: Command) => void;
}

export function Feed({ state, showHud, expandRef, onExpand, send }: FeedProps) {
  const feed = useRef<HTMLElement>(null);
  useFeedZoomMouse(feed, send);
  return (
    <section ref={feed} className="feed" aria-label="Live feed">
      {state.links.cam === "OK" ? <Video /> : <p className="mono muted">NO SIGNAL</p>}
      {showHud && <FeedHud state={state} />}
      {!showHud && state.cam.source === "clip" && (
        // Hiding the HUD never hides that this is a test clip.
        <div className="feed-hud">
          <div className="hud hud-top-left">
            <ClipBadge state={state} />
          </div>
        </div>
      )}
      <button
        ref={expandRef}
        type="button"
        className="expand"
        aria-label="Focus view"
        onClick={onExpand}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
        </svg>
      </button>
    </section>
  );
}
