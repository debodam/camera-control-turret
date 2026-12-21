import type { ConsoleState } from "../data/source";
import { HeadingTape } from "./HeadingTape";
import { ModeBadge, Readouts } from "./Readouts";
import { Reticle } from "./Reticle";
import { TiltLadder } from "./TiltLadder";

/** Drawn over the console feed. The reticle only shows with live video. */
export function FeedHud({ state }: { state: ConsoleState }) {
  const { cam, turret, latency_ms: latency } = state;
  return (
    <div className="feed-hud">
      {state.links.cam === "OK" && <Reticle hfov={cam.hfov} />}
      <div className="hud hud-top-left">
        <span className="hud-item camera-label mono">
          {cam.name ? `CAM 01 / ${cam.name}` : "CAM 01"}
        </span>
        <ModeBadge mode={state.mode} />
      </div>
      <HeadingTape pan={turret.pan} />
      <TiltLadder tilt={turret.tilt} />
      <div className="hud hud-bottom-left">
        <Readouts state={state}>
          <span className="hud-item mono">{`SLEW ${Math.round(turret.slew)}°/s`}</span>
        </Readouts>
      </div>
      <div className="hud hud-bottom-right">
        <span className="hud-item mono muted">
          {`LATENCY CMD→MOVE ${latency === null ? "--" : `${Math.round(latency)} ms`}`}
        </span>
      </div>
    </div>
  );
}
