import type { ConsoleSource, Snapshot } from "./source";
import { NOTHING_CONNECTED } from "./source";

const SNAPSHOT: Snapshot = { state: NOTHING_CONNECTED, log: [] };

/** Runs the console without a backend. Nothing is connected, so it never changes. */
export class MockSource implements ConsoleSource {
  getSnapshot(): Snapshot {
    return SNAPSHOT;
  }

  subscribe(): () => void {
    return () => {};
  }

  /** There is no backend to send it to. */
  send(): void {}

  /** No backend, so no clips. */
  listClips(): Promise<string[]> {
    return Promise.resolve([]);
  }
}
