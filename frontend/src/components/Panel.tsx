import { useId, type ReactNode } from "react";

interface PanelProps {
  title: string;
  className: string;
  children: ReactNode;
}

export function Panel({ title, className, children }: PanelProps) {
  const titleId = useId();
  return (
    <section className={`panel ${className}`} aria-labelledby={titleId}>
      <header className="panel-header">
        <h2 id={titleId}>{title}</h2>
        {/* Empty until the panel has a value to show, like "3 ACTIVE". */}
        <span className="panel-meta mono muted" />
      </header>
      {children}
    </section>
  );
}
