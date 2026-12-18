/** -4 becomes "-04". */
function formatTilt(degrees: number): string {
  const rounded = Math.round(degrees);
  return `${rounded < 0 ? "-" : "+"}${String(Math.abs(rounded)).padStart(2, "0")}`;
}

export function TiltLadder({ tilt }: { tilt: number }) {
  return (
    <div className="tilt-ladder mono" role="img" aria-label="Tilt">
      <span>+20</span>
      <span>+10</span>
      <span className="current">{formatTilt(tilt)} ◂</span>
      <span>-10</span>
      <span>-20</span>
    </div>
  );
}
