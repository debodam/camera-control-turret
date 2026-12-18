import { Button } from "../components/Button";
import type { ConsoleState } from "../data/source";

/** "±20" when the limits are symmetric, otherwise "-30 +45". */
function formatLimits([low, high]: [number, number]): string {
  return low === -high ? `±${high}` : `${low} +${high}`;
}

export function ControlRow({ state }: { state: ConsoleState }) {
  const { pan, tilt } = state.turret.limits;
  return (
    <div className="control-row">
      <Button primary>Start sweep</Button>
      <Button>Recentre</Button>
      <Button>Record</Button>
      <Button>Snapshot</Button>
      <span className="status mono muted">
        {`OPERATOR IN CONTROL / SWEEP IDLE / LIMITS PAN ${formatLimits(pan)} TILT ${formatLimits(tilt)}`}
      </span>
    </div>
  );
}
