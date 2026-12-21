import { Button } from "../components/Button";
import type { Command, ConsoleState } from "../data/source";
import { ClipSwitch } from "./ClipSwitch";

/** "±20" when the limits are symmetric, otherwise "-30 +45". */
function formatLimits([low, high]: [number, number]): string {
  return low === -high ? `±${high}` : `${low} +${high}`;
}

interface ControlRowProps {
  state: ConsoleState;
  send: (command: Command) => void;
  listClips: () => Promise<string[]>;
}

export function ControlRow({ state, send, listClips }: ControlRowProps) {
  const { pan, tilt } = state.turret.limits;
  return (
    <div className="control-row">
      <Button primary>Start sweep</Button>
      <Button>Recentre</Button>
      <Button>Record</Button>
      <Button>Snapshot</Button>
      <ClipSwitch clipMode={state.cam.source === "clip"} send={send} listClips={listClips} />
      <span className="status mono muted">
        {`OPERATOR IN CONTROL / SWEEP IDLE / LIMITS PAN ${formatLimits(pan)} TILT ${formatLimits(tilt)}`}
      </span>
    </div>
  );
}
