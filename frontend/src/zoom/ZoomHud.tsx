import { effectiveHfov } from "../components/lens";
import { Video } from "../components/Video";
import type { ConsoleState } from "../data/source";
import { useZoomLevel } from "./useZoomLevel";

type Zoom = ConsoleState["zoom"];

/** 0.5 becomes "0.5x", 2 becomes "2x". */
export function formatLevel(level: number): string {
  return `${Number(level.toFixed(1))}x`;
}

/**
 * The digital level to draw, and whether the zoom extras (bar, inset, hint) show.
 * They appear when zooming in, fade while zooming back to the base, then go.
 */
export function useZoomView(zoom: Zoom) {
  const shown = useZoomLevel(zoom.level, zoom.target);
  const zoomingIn = zoom.target > 1;
  const extras = zoomingIn || shown > 1;
  return { shown, extras, extrasClass: zoomingIn ? "zoom-extras" : "zoom-extras fading" };
}

/** Bottom left, above PAN and TILT: ADS tag while held, the level, and the field of view. */
export function ZoomRow({ zoom, hfov, shown }: { zoom: Zoom; hfov: number | null; shown: number }) {
  const narrow = shown > 1;
  const fov = hfov === null ? "--" : `${effectiveHfov(hfov, shown).toFixed(1)}°`;
  const kind = zoom.kind === "DIGITAL" ? "D-ZOOM" : zoom.kind;
  return (
    <div className="hud-row zoom-row">
      {zoom.ads && <span className="hud-item mono ads-tag">ADS</span>}
      <span className="hud-item mono zoom-level">{`${(zoom.lens * shown).toFixed(1)}x ${kind}`}</span>
      <span className="hud-item mono zoom-fov">{`${narrow ? "NFOV" : "WFOV"} ${fov}`}</span>
    </div>
  );
}

// Sizes from zoom-ads.reference.html, measured from the bar's top left corner.
const BAR_W = 56;
const BAR_H = 352;
const MID = BAR_W / 2;
const TRACK_TOP = 38; // the track is 280 px long
const TRACK_BOTTOM = 318;
const TICK_TOP = 54; // the end presets sit 16 px inside the track
const TICK_BOTTOM = 302;
const TICK_HALF = 8;
const THUMB_W = 24;
const THUMB_H = 10;
const LABEL_X = -6;
const LABEL_DROP = 4;

/** Where a level sits on the bar: presets are evenly spaced, levels between them in between. */
function barY(presets: number[], level: number): number {
  if (presets.length < 2) return TICK_BOTTOM;
  const spacing = (TICK_BOTTOM - TICK_TOP) / (presets.length - 1);
  const above = presets.findIndex((preset) => preset >= level);
  if (above <= 0) return TICK_BOTTOM;
  if (above === -1) return TICK_TOP;
  const below = above - 1;
  const part = (level - presets[below]) / (presets[above] - presets[below]);
  return TICK_BOTTOM - (below + part) * spacing;
}

/** Right edge, vertically centred: W at the bottom, T at the top, a tick per preset. */
export function ZoomBar({ zoom, shown, className }: { zoom: Zoom; shown: number; className: string }) {
  const thumb = barY(zoom.presets, shown);
  return (
    <svg
      className={`zoom-bar ${className}`}
      width={BAR_W}
      height={BAR_H}
      role="img"
      aria-label="Zoom"
    >
      <rect className="zoom-bar-scrim" width={BAR_W} height={BAR_H} rx={3} />
      <text className="zoom-bar-end" x={MID} y={26} textAnchor="middle">
        T
      </text>
      <text className="zoom-bar-end" x={MID} y={340} textAnchor="middle">
        W
      </text>
      <path className="zoom-bar-track" d={`M${MID} ${TRACK_TOP}V${TRACK_BOTTOM}`} />
      {zoom.presets.map((preset) => {
        const y = barY(zoom.presets, preset);
        return (
          <g key={preset}>
            <path className="zoom-bar-tick" d={`M${MID - TICK_HALF} ${y}H${MID + TICK_HALF}`} />
            <text
              className={preset === zoom.target ? "zoom-bar-label current" : "zoom-bar-label"}
              x={LABEL_X}
              y={y + LABEL_DROP}
              textAnchor="end"
            >
              {formatLevel(zoom.lens * preset)}
            </text>
          </g>
        );
      })}
      <path className="zoom-bar-fill" d={`M${MID} ${TICK_BOTTOM}V${thumb}`} />
      <rect
        className="zoom-bar-thumb"
        x={MID - THUMB_W / 2}
        y={thumb - THUMB_H / 2}
        width={THUMB_W}
        height={THUMB_H}
        rx={2}
      />
    </svg>
  );
}

/** The whole frame, small, with an ACCENT rectangle where the zoomed view is. */
export function Overview({ lens, shown, live }: { lens: number; shown: number; live: boolean }) {
  const w = 100 / shown;
  const h = 56.25 / shown;
  return (
    <div className="overview">
      <span className="overview-title mono">{`OVERVIEW ${formatLevel(lens)}`}</span>
      <div className="overview-picture">
        {live && <Video path="/overview.mjpg" alt="Whole frame" />}
        <svg viewBox="0 0 100 56.25" preserveAspectRatio="none" aria-hidden="true">
          <rect x={50 - w / 2} y={28.125 - h / 2} width={w} height={h} />
        </svg>
      </div>
    </div>
  );
}

export function ZoomHint() {
  return <span className="hud-item mono zoom-hint">Z HOLD / WHEEL STEP / 0 RESET</span>;
}
