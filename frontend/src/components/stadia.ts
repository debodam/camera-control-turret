/** Degree marks for the reticle. The rule is "Reticle" in DESIGN.md section 4. */
import { effectiveHfov, offsetPx } from "./lens";

const STEPS_DEG = [1, 2, 5, 10, 15];
const MIN_SPACING_PX = 62;
const MARKS = 3;

export interface Stadia {
  step: number;
  /** Distance from the centre in pixels for each mark: step, 2 x step, 3 x step. */
  marks: { deg: number; px: number }[];
}

/**
 * Marks on the pinhole model (lens.ts) at digital zoom `zoom`. The step is the smallest whose
 * first mark is at least 62 px from the centre. Null if no step is far enough out.
 */
export function stadia(widthPx: number, hfovDeg: number, zoom = 1): Stadia | null {
  const hfov = effectiveHfov(hfovDeg, zoom);
  const at = (deg: number) => offsetPx(deg, widthPx, hfov);
  const step = STEPS_DEG.find((deg) => at(deg) >= MIN_SPACING_PX);
  if (step === undefined) return null;
  const marks = Array.from({ length: MARKS }, (_, i) => (i + 1) * step);
  return { step, marks: marks.map((deg) => ({ deg, px: at(deg) })) };
}
