import { useRef, type MouseEventHandler, type Ref } from "react";
import { Button } from "../components/Button";
import { CamChip } from "../components/CamChip";
import { Chip } from "../components/Chip";
import { ClipBadge, ModeBadge, Readouts } from "../components/Readouts";
import { Reticle } from "../components/Reticle";
import { useClock } from "../components/useClock";
import { Video } from "../components/Video";
import { LINK_LOST, type Command, type ConsoleState } from "../data/source";
import { useFeedZoomMouse } from "../zoom/input";
import { Overview, useZoomView, ZoomBar, ZoomHint, ZoomRow } from "../zoom/ZoomHud";

interface FocusViewProps {
  state: ConsoleState;
  showHud: boolean;
  backRef: Ref<HTMLButtonElement>;
  onBack: MouseEventHandler;
  send: (command: Command) => void;
}

/** Hiding the HUD keeps the way back, and the warning that the link is lost. */
export function FocusView({ state, showHud, backRef, onBack, send }: FocusViewProps) {
  const { local } = useClock();
  const { zoom } = state;
  const { shown, extras, extrasClass } = useZoomView(zoom);
  const live = state.links.cam === "OK";
  const video = useRef<HTMLDivElement>(null);
  useFeedZoomMouse(video, send);
  return (
    <main className="focus-view">
      <div ref={video} className="focus-video">
        {live ? (
          <>
            <Video />
            {showHud && <Reticle hfov={state.cam.hfov} zoom={shown} />}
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
            {extras && <ZoomBar zoom={zoom} shown={shown} className={extrasClass} />}
            <div className="hud hud-bottom-left hud-stack">
              <ZoomRow zoom={zoom} hfov={state.cam.hfov} shown={shown} />
              <div className="hud-row">
                <Readouts state={state} zoomLevel={shown} />
              </div>
            </div>
            <div className="hud hud-bottom-right hud-stack hud-stack-end">
              {extras && (
                <div className={extrasClass}>
                  <Overview lens={zoom.lens} shown={shown} live={live} />
                </div>
              )}
              <div className="hud-row">
                {extras && (
                  <div className={extrasClass}>
                    <ZoomHint />
                  </div>
                )}
                <ClipBadge state={state} />
                <ModeBadge mode={state.mode} />
              </div>
            </div>
          </>
        )}
        {!showHud && state.cam.source === "clip" && (
          // Hiding the HUD never hides that this is a test clip.
          <div className="hud hud-bottom-right">
            <ClipBadge state={state} />
          </div>
        )}
      </div>
    </main>
  );
}
