import type { ReactNode } from "react";

// Icon shapes from docs/design/console-full.reference.html.
const TABS: { name: string; icon: ReactNode }[] = [
  {
    name: "LIVE",
    icon: (
      <>
        <rect x="3" y="6" width="13" height="12" rx="1" />
        <path d="M16 10l5-3v10l-5-3" />
      </>
    ),
  },
  { name: "THERMAL", icon: <path d="M12 3a4 4 0 0 0-4 4v6a5 5 0 1 0 8 0V7a4 4 0 0 0-4-4z" /> },
  {
    name: "SWEEP",
    icon: (
      <>
        <path d="M3 12a9 9 0 0 1 18 0" />
        <path d="M12 12l6-5" />
      </>
    ),
  },
  { name: "RF", icon: <path d="M3 18l4-8 4 5 4-11 6 14" /> },
  {
    name: "AIR",
    icon: <path d="M2 14l9-2 3-8 2 1-1 7 7 2v2l-8 1-2 5h-2l1-5-9 0z" />,
  },
  { name: "LOG", icon: <path d="M4 6h16M4 12h16M4 18h10" /> },
];

interface RailProps {
  active: string;
  onSelect: (tab: string) => void;
}

export function Rail({ active, onSelect }: RailProps) {
  return (
    <nav className="rail" aria-label="Views">
      {TABS.map(({ name, icon }) => (
        <button
          key={name}
          type="button"
          className="tab"
          aria-pressed={name === active}
          onClick={() => onSelect(name)}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            {icon}
          </svg>
          {name}
        </button>
      ))}
    </nav>
  );
}
