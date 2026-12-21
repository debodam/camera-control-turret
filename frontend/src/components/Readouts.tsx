import type { ReactNode } from "react";
import type { ConsoleState } from "../data/source";

/** 12.4 becomes "+012.4°". */
function formatAngle(degrees: number): string {
  const size = Math.abs(degrees).toFixed(1);
  const sign = degrees < 0 && Number(size) !== 0 ? "-" : "+";
  return `${sign}${size.padStart(5, "0")}°`;
}

/**
 * The PAN, TILT and ZOOM readouts that both views show. `children` go before ZOOM.
 * ZOOM is lens-equivalent, at the digital level `zoomLevel` (the animated one, if given).
 */
export function Readouts({
  state,
  zoomLevel,
  children,
}: {
  state: ConsoleState;
  zoomLevel?: number;
  children?: ReactNode;
}) {
  const { turret, zoom } = state;
  const level = zoom.lens * (zoomLevel ?? zoom.level);
  return (
    <>
      <span className="hud-item mono">
        PAN <b>{formatAngle(turret.pan)}</b>
      </span>
      <span className="hud-item mono">
        TILT <b>{formatAngle(turret.tilt)}</b>
      </span>
      {children}
      <span className="hud-item mono">{`ZOOM ${level.toFixed(1)}x ${zoom.kind}`}</span>
    </>
  );
}

/** Marks a test clip on the video (V2), styled like the NIGHT badge. Nothing in live mode. */
export function ClipBadge({ state }: { state: ConsoleState }) {
  return state.cam.source === "clip" ? <span className="hud-item mono mode-clip">CLIP</span> : null;
}

export function ModeBadge({ mode }: { mode: ConsoleState["mode"] }) {
  return (
    <span className={`hud-item mono ${mode === "DAY" ? "mode-day" : "mode-night"}`}>{mode}</span>
  );
}
