import { useEffect, useState } from "react";

export function formatTime(hours: number, minutes: number, seconds: number): string {
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

/** UTC and local time as HH:MM:SS, updated as each second starts. */
export function useClock(): { utc: string; local: string } {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), 1000 - (Date.now() % 1000));
    return () => clearTimeout(timer);
  }, [now]);
  return {
    utc: formatTime(now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()),
    local: formatTime(now.getHours(), now.getMinutes(), now.getSeconds()),
  };
}
