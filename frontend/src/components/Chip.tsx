export type ChipLevel = "ok" | "warn" | "off" | "neutral" | "err";

export function Chip({ level, children }: { level: ChipLevel; children: string }) {
  return <span className={`chip mono chip-${level}`}>{children}</span>;
}
