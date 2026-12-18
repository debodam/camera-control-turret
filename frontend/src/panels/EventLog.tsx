import { EmptyState } from "../components/EmptyState";
import { Panel } from "../components/Panel";
import { formatTime } from "../components/useClock";
import { DISCONNECTED, type ConsoleEvent } from "../data/source";

function localTime(seconds: number): string {
  const date = new Date(seconds * 1000);
  return formatTime(date.getHours(), date.getMinutes(), date.getSeconds());
}

export function EventLog({ log }: { log: readonly ConsoleEvent[] }) {
  return (
    <Panel title="EVENT LOG" className="event-log">
      {log.length === 0 ? (
        <EmptyState reason="No events yet" sensor={false} />
      ) : (
        <ol className="log mono">
          {log.map(({ t, kind, text }, index) => (
            <li key={log.length - index}>
              <span className="muted">{localTime(t)}</span>
              <span className={text === DISCONNECTED ? "log-kind-err" : "log-kind"}>{kind}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
