import type { MouseEventHandler, Ref } from "react";
import { FeedHud } from "../components/FeedHud";
import { Video } from "../components/Video";
import type { ConsoleState } from "../data/source";

interface FeedProps {
  state: ConsoleState;
  showHud: boolean;
  expandRef: Ref<HTMLButtonElement>;
  onExpand: MouseEventHandler;
}

export function Feed({ state, showHud, expandRef, onExpand }: FeedProps) {
  return (
    <section className="feed" aria-label="Live feed">
      {state.links.cam === "OK" ? <Video /> : <p className="mono muted">NO SIGNAL</p>}
      {showHud && <FeedHud state={state} />}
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
