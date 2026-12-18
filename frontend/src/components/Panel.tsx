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
      <h2 id={titleId}>{title}</h2>
      {children}
    </section>
  );
}
