import { EmptyState } from "../components/EmptyState";
import { Panel } from "../components/Panel";

export function Panorama() {
  return (
    <Panel title="PANORAMA" className="panorama">
      <EmptyState reason="Turret not connected" />
    </Panel>
  );
}
