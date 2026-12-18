export function EmptyState({ reason }: { reason: string }) {
  return (
    <div className="empty-state mono muted">
      <p>NO SOURCE</p>
      <p>{reason}</p>
    </div>
  );
}
