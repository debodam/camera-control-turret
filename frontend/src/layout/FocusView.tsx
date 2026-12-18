import type { MouseEventHandler, Ref } from "react";
import { Button } from "../components/Button";
import { CamChip } from "../components/CamChip";
import { Chip } from "../components/Chip";
import { Crosshair } from "../components/Crosshair";
import { useClock } from "../components/useClock";
import { Video } from "../components/Video";
import { LINK_LOST, type ConsoleState } from "../data/source";

interface FocusViewProps {
  state: ConsoleState;
  backRef: Ref<HTMLButtonElement>;
  onBack: MouseEventHandler;
}

/** 12.4 becomes "+012.4°". */
function formatAngle(degrees: number): string {
  const size = Math.abs(degrees).toFixed(1);
  const sign = degrees < 0 && Number(size) !== 0 ? "-" : "+";
  return `${sign}${size.padStart(5, "0")}°`;
}

export function FocusView({ state, backRef, onBack }: FocusViewProps) {
  const { local } = useClock();
  return (
    <main className="focus-view">
      <div className="focus-video">
        {state.links.cam === "OK" ? (
          <>
            <Video />
            <Crosshair />
          </>
        ) : (
          <p className="no-signal mono muted">NO SIGNAL</p>
        )}

        <div className="hud hud-top-left">
          <h1>MISSION CONSOLE</h1>
          <div className="hud-chips">
            {state.links.backend === LINK_LOST && <Chip level="err">LINK LOST</Chip>}
            <CamChip state={state} />
            <Chip level="off">{`TURRET ${state.links.turret}`}</Chip>
          </div>
        </div>

        <div className="hud hud-top-right">
          <span className="hud-item focus-clock mono">{local}</span>
          <span className="hud-item focus-fps mono">{state.cam.fps.toFixed(1)} FPS</span>
          <Button ref={backRef} onClick={onBack}>
            Back to console
          </Button>
        </div>

        <div className="hud hud-bottom-left">
          <span className="hud-item mono">
            PAN <b>{formatAngle(state.turret.pan)}</b>
          </span>
          <span className="hud-item mono">
            TILT <b>{formatAngle(state.turret.tilt)}</b>
          </span>
        </div>

        <div className="hud hud-bottom-right">
          <span className={`hud-item mono ${state.mode === "DAY" ? "mode-day" : "mode-night"}`}>
            {state.mode}
          </span>
        </div>
      </div>
    </main>
  );
}
