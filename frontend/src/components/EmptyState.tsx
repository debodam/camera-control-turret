interface EmptyStateProps {
  reason: string;
  /** False for panels that aren't fed by a sensor, which leave out NO SOURCE. */
  sensor?: boolean;
}

export function EmptyState({ reason, sensor = true }: EmptyStateProps) {
  return (
    <div className="empty-state mono muted">
      {sensor && <p>NO SOURCE</p>}
      <p>{reason}</p>
    </div>
  );
}
