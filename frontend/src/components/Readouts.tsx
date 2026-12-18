import type { ReactNode } from "react";
import type { ConsoleState } from "../data/source";

/** 12.4 becomes "+012.4°". */
function formatAngle(degrees: number): string {
  const size = Math.abs(degrees).toFixed(1);
  const sign = degrees < 0 && Number(size) !== 0 ? "-" : "+";
  return `${sign}${size.padStart(5, "0")}°`;
}

/** The PAN, TILT and ZOOM readouts that both views show. `children` go before ZOOM. */
export function Readouts({ state, children }: { state: ConsoleState; children?: ReactNode }) {
  const { turret, zoom } = state;
  return (
    <>
      <span className="hud-item mono">
        PAN <b>{formatAngle(turret.pan)}</b>
      </span>
      <span className="hud-item mono">
        TILT <b>{formatAngle(turret.tilt)}</b>
      </span>
      {children}
      <span className="hud-item mono">{`ZOOM ${zoom.level.toFixed(1)}x ${zoom.kind}`}</span>
    </>
  );
}

export function ModeBadge({ mode }: { mode: ConsoleState["mode"] }) {
  return (
    <span className={`hud-item mono ${mode === "DAY" ? "mode-day" : "mode-night"}`}>{mode}</span>
  );
}
