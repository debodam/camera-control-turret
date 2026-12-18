import { EmptyState } from "../components/EmptyState";
import { Panel } from "../components/Panel";

export function EventLog() {
  return (
    <Panel title="EVENT LOG" className="event-log">
      <EmptyState reason="No events yet" sensor={false} />
    </Panel>
  );
}
