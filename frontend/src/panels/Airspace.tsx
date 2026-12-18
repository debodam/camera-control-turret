import { EmptyState } from "../components/EmptyState";
import { Panel } from "../components/Panel";

export function Airspace() {
  return (
    <Panel title="AIRSPACE" className="airspace">
      <EmptyState reason="ADS-B not connected" />
    </Panel>
  );
}
