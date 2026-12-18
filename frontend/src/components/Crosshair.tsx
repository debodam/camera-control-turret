/** Four strokes, 2 px wide and 18 px long, around a 20 px gap. */
export function Crosshair() {
  return (
    <svg
      className="crosshair"
      width="56"
      height="56"
      viewBox="0 0 56 56"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M28 0v18M28 38v18M0 28h18M38 28h18" />
    </svg>
  );
}
