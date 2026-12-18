import { useEffect, useState } from "react";
import { Chip } from "../components/Chip";
import type { ConsoleState } from "../data/source";

/** The current time, updated as each second starts. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), 1000 - (Date.now() % 1000));
    return () => clearTimeout(timer);
  }, [now]);
  return now;
}

function formatTime(hours: number, minutes: number, seconds: number): string {
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

function Clocks() {
  const now = useNow();
  const utc = formatTime(now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds());
  const local = formatTime(now.getHours(), now.getMinutes(), now.getSeconds());
  return (
    <div className="clocks mono">
      <span className="muted">UTC {utc}</span>
      <span>LOCAL {local}</span>
    </div>
  );
}

export function TopBar({ state }: { state: ConsoleState }) {
  const { cam, turret, sdr, adsb, input } = state.links;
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
        <Chip level="off">{`CAM ${cam}`}</Chip>
        <Chip level="off">{`TURRET ${turret}`}</Chip>
        <Chip level="off">{`SDR ${sdr}`}</Chip>
        <Chip level="off">{`ADS-B ${adsb}`}</Chip>
        <Chip level="neutral">{`INPUT ${input}`}</Chip>
      </div>
      <Clocks />
    </header>
  );
}
