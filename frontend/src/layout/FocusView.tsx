import type { MouseEventHandler, Ref } from "react";
import { Button } from "../components/Button";
import { CamChip } from "../components/CamChip";
import { Chip } from "../components/Chip";
import { ModeBadge, Readouts } from "../components/Readouts";
import { Reticle } from "../components/Reticle";
import { useClock } from "../components/useClock";
import { Video } from "../components/Video";
import { LINK_LOST, type ConsoleState } from "../data/source";

interface FocusViewProps {
  state: ConsoleState;
  showHud: boolean;
  backRef: Ref<HTMLButtonElement>;
  onBack: MouseEventHandler;
}

/** Hiding the HUD keeps the way back, and the warning that the link is lost. */
export function FocusView({ state, showHud, backRef, onBack }: FocusViewProps) {
  const { local } = useClock();
  return (
    <main className="focus-view">
      <div className="focus-video">
        {state.links.cam === "OK" ? (
          <>
            <Video />
            {showHud && <Reticle hfov={state.cam.hfov} />}
          </>
        ) : (
          <p className="no-signal mono muted">NO SIGNAL</p>
        )}

        <div className="hud hud-top-left">
          {showHud && <h1>MISSION CONSOLE</h1>}
          <div className="hud-chips">
            {state.links.backend === LINK_LOST && <Chip level="err">LINK LOST</Chip>}
            {showHud && (
              <>
                <CamChip state={state} />
                <Chip level="off">{`TURRET ${state.links.turret}`}</Chip>
              </>
            )}
          </div>
        </div>

        <div className="hud hud-top-right">
          {showHud && (
            <>
              <span className="hud-item focus-clock mono">{local}</span>
              <span className="hud-item focus-fps mono">{state.cam.fps.toFixed(1)} FPS</span>
            </>
          )}
          <Button ref={backRef} onClick={onBack}>
            Back to console
          </Button>
        </div>

        {showHud && (
          <>
            <div className="hud hud-bottom-left">
              <Readouts state={state} />
            </div>
            <div className="hud hud-bottom-right">
              <ModeBadge mode={state.mode} />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
