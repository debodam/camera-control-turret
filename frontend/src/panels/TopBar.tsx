import { CamChip } from "../components/CamChip";
import { Chip } from "../components/Chip";
import { useClock } from "../components/useClock";
import { LINK_LOST, type ConsoleState } from "../data/source";

function Clocks() {
  const { utc, local } = useClock();
  return (
    <div className="clocks mono">
      <span className="muted">UTC {utc}</span>
      <span>LOCAL {local}</span>
    </div>
  );
}

export function TopBar({ state }: { state: ConsoleState }) {
  const { backend, turret, sdr, adsb, input } = state.links;
  return (
    <header className="topbar">
      <div className="brand">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3" />
          <path d="M12 1v5M12 18v5M1 12h5M18 12h5" />
        </svg>
        <div>
          <h1>MISSION CONSOLE</h1>
          <p className="mono muted">SITE 01 / DESK TURRET</p>
        </div>
      </div>
      <div className="chips">
        {backend === LINK_LOST && <Chip level="err">LINK LOST</Chip>}
        <CamChip state={state} />
        <Chip level="off">{`TURRET ${turret}`}</Chip>
        <Chip level="off">{`SDR ${sdr}`}</Chip>
        <Chip level="off">{`ADS-B ${adsb}`}</Chip>
        <Chip level={input === "OFF" ? "off" : "neutral"}>{`INPUT ${input}`}</Chip>
      </div>
      <Clocks />
    </header>
  );
}
