import { EmptyState } from "../components/EmptyState";
import { Panel } from "../components/Panel";

export function Tracks() {
  return (
    <Panel title="TRACKS" className="tracks panel-divided">
      <EmptyState reason="Camera not connected" />
    </Panel>
  );
}
