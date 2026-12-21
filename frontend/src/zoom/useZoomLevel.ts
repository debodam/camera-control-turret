import { useEffect, useRef, useState } from "react";

/** Zoom changes take this long, with the same ease-out as the backend's picture. */
export const ZOOM_TRANSITION_MS = 150;

export function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/**
 * The digital level to draw, animating to each new target like the backend's picture does,
 * so the stadia move with it. Starts at `level`, which the state reports.
 */
export function useZoomLevel(level: number, target: number): number {
  const [shown, setShown] = useState(level);
  const current = useRef(level);

  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(Math.max((now - start) / ZOOM_TRANSITION_MS, 0), 1);
      current.current = from + (target - from) * easeOut(progress);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
