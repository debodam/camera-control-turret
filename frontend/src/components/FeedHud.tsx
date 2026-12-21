import type { ConsoleState } from "../data/source";
import { Overview, useZoomView, ZoomBar, ZoomHint, ZoomRow } from "../zoom/ZoomHud";
import { HeadingTape } from "./HeadingTape";
import { ClipBadge, ModeBadge, Readouts } from "./Readouts";
import { Reticle } from "./Reticle";
import { TiltLadder } from "./TiltLadder";

/**
 * Drawn over the console feed. The reticle only shows with live video.
 * Zoomed in, the zoom bar takes the tilt ladder's place.
 */
export function FeedHud({ state }: { state: ConsoleState }) {
  const { cam, turret, zoom, latency_ms: latency } = state;
  const { shown, extras, extrasClass } = useZoomView(zoom);
  const live = state.links.cam === "OK";
  return (
    <div className="feed-hud">
      {live && <Reticle hfov={cam.hfov} zoom={shown} />}
      <div className="hud hud-top-left">
        <span className="hud-item camera-label mono">
          {cam.name ? `CAM 01 / ${cam.name}` : "CAM 01"}
        </span>
        <ModeBadge mode={state.mode} />
        <ClipBadge state={state} />
      </div>
      <HeadingTape pan={turret.pan} />
      {extras ? <ZoomBar zoom={zoom} shown={shown} className={extrasClass} /> : <TiltLadder tilt={turret.tilt} />}
      <div className="hud hud-bottom-left hud-stack">
        <ZoomRow zoom={zoom} hfov={cam.hfov} shown={shown} />
        <div className="hud-row">
          <Readouts state={state} zoomLevel={shown}>
            <span className="hud-item mono">{`SLEW ${Math.round(turret.slew)}°/s`}</span>
          </Readouts>
        </div>
      </div>
      <div className="hud hud-bottom-right hud-stack hud-stack-end">
        {extras && (
          <div className={`hud-stack hud-stack-end ${extrasClass}`}>
            <Overview lens={zoom.lens} shown={shown} live={live} />
            <ZoomHint />
          </div>
        )}
        <span className="hud-item mono muted">
          {`LATENCY CMD→MOVE ${latency === null ? "--" : `${Math.round(latency)} ms`}`}
        </span>
      </div>
    </div>
  );
}
