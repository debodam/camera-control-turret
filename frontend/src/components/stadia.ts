/** Degree marks for the reticle. The rule is "Reticle" in DESIGN.md section 4. */

const STEPS_DEG = [1, 2, 5, 10, 15];
const MIN_SPACING_PX = 62;
const MARKS = 3;

export interface Stadia {
  step: number;
  /** Distance from the centre in pixels for each mark: step, 2 x step, 3 x step. */
  marks: { deg: number; px: number }[];
}

/**
 * Pixels per degree = feed width / effective HFOV, where effective HFOV = HFOV / zoom.
 * The step is the smallest whose spacing is at least 62 px. Null if no step is wide enough.
 */
export function stadia(widthPx: number, hfovDeg: number, zoom = 1): Stadia | null {
  const pxPerDeg = widthPx / (hfovDeg / zoom);
  const step = STEPS_DEG.find((deg) => deg * pxPerDeg >= MIN_SPACING_PX);
  if (step === undefined) return null;
  const marks = Array.from({ length: MARKS }, (_, i) => (i + 1) * step);
  return { step, marks: marks.map((deg) => ({ deg, px: deg * pxPerDeg })) };
}
