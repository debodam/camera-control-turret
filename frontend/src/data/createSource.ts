import { LiveSource } from "./liveSource";
import { MockSource } from "./mockSource";
import type { ConsoleSource } from "./source";

/** Picks the source from the URL: ?source=mock, or live for anything else. */
export function createSource(search: string): ConsoleSource {
  return new URLSearchParams(search).get("source") === "mock" ? new MockSource() : new LiveSource();
}
