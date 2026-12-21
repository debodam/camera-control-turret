/**
 * The camera as a pinhole, for the reticle and zoom. Angles are not linear across the picture:
 * a mark `a` degrees off centre sits at f_px x tan(a), not a x width / HFOV. On the 108 degree
 * ultra-wide the linear formula puts a 30 degree mark a third too far out.
 */

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const degrees = (radians: number) => (radians * 180) / Math.PI;

/** The focal length in pixels for a picture drawn `widthPx` wide. */
export function focalPx(widthPx: number, hfovDeg: number): number {
  return widthPx / 2 / Math.tan(radians(hfovDeg) / 2);
}

/** The field of view at digital zoom `level`: 2 x atan(tan(HFOV / 2) / level), not HFOV / level. */
export function effectiveHfov(hfovDeg: number, level: number): number {
  if (level === 1) return hfovDeg;
  return 2 * degrees(Math.atan(Math.tan(radians(hfovDeg) / 2) / level));
}

/** How far from the centre, in pixels, a point `angleDeg` off the axis is drawn. */
export function offsetPx(angleDeg: number, widthPx: number, hfovDeg: number): number {
  return focalPx(widthPx, hfovDeg) * Math.tan(radians(angleDeg));
}
