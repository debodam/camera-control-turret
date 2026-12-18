import { EmptyState } from "../components/EmptyState";
import { Panel } from "../components/Panel";

export function Rf() {
  return (
    <Panel title="RF / WATERFALL" className="rf">
      <EmptyState reason="RTL-SDR not connected" />
    </Panel>
  );
}
