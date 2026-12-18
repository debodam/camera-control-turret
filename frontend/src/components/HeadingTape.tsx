import type { CSSProperties } from "react";

const TICK_DEG = 30;
const TICKS_EACH_SIDE = 3; // one more than fits, so a tick slides in from the edge

/** -30 becomes "330", and 0 becomes "N". */
function formatHeading(degrees: number): string {
  const heading = ((degrees % 360) + 360) % 360;
  return heading === 0 ? "N" : String(heading).padStart(3, "0");
}

/** Slides under a fixed caret. The tick nearest the current heading is bright. */
export function HeadingTape({ pan }: { pan: number }) {
  const nearest = Math.round(pan / TICK_DEG);
  const ticks = Array.from(
    { length: 2 * TICKS_EACH_SIDE + 1 },
    (_, i) => nearest - TICKS_EACH_SIDE + i,
  );
  return (
    <div className="heading-tape mono" role="img" aria-label="Heading">
      <div className="heading-ticks">
        {ticks.map((tick) => (
          <span
            key={tick}
            className={tick === nearest ? "current" : undefined}
            style={{ "--offset": tick - pan / TICK_DEG } as CSSProperties}
          >
            {formatHeading(tick * TICK_DEG)}
          </span>
        ))}
      </div>
      <svg width="10" height="6" viewBox="0 0 10 6" fill="currentColor" aria-hidden="true">
        <path d="M0 6 5 0l5 6z" />
      </svg>
    </div>
  );
}
