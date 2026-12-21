import {
  DISCONNECTED,
  LINK_LOST,
  NOTHING_CONNECTED,
  type ConsoleEvent,
  type ConsoleSource,
  type Command,
  type ConsoleState,
  type Snapshot,
} from "./source";

const FIRST_RETRY_MS = 500;
const MAX_RETRY_MS = 5000;
const SILENCE_MS = 1000; // 15 missed states
const MAX_LOG_ENTRIES = 200;

/** The last known state, but with no link claiming to be healthy. */
function withLinkLost(state: ConsoleState): ConsoleState {
  return {
    ...state,
    links: {
      backend: LINK_LOST,
      cam: "OFF",
      turret: "OFF",
      sdr: "OFF",
      adsb: "OFF",
      input: "OFF",
    },
  };
}

/**
 * Gets its data from the backend, and keeps trying to reconnect when the link drops.
 * A backend that goes silent counts as lost too, even while its socket is open.
 */
export class LiveSource implements ConsoleSource {
  private snapshot: Snapshot = { state: withLinkLost(NOTHING_CONNECTED), log: [] };
  private readonly listeners = new Set<() => void>();
  private retryMs = FIRST_RETRY_MS;
  private linked = false;
  private silenceTimer?: ReturnType<typeof setTimeout>;
  private socket?: WebSocket;

  constructor() {
    this.log("SESSION", "Session started");
    this.connect();
  }

  getSnapshot(): Snapshot {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  send(command: Command): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(command));
  }

  async listClips(): Promise<string[]> {
    try {
      const response = await fetch("/api/clips");
      if (!response.ok) return [];
      return ((await response.json()) as { clips: string[] }).clips;
    } catch {
      return [];
    }
  }

  private connect(): void {
    const { protocol, host } = window.location;
    const socket = new WebSocket(`${protocol === "https:" ? "wss" : "ws"}://${host}/ws`);
    this.socket = socket;

    socket.onopen = () => {
      this.retryMs = FIRST_RETRY_MS;
      this.linkUp();
    };

    socket.onmessage = ({ data }: MessageEvent<string>) => {
      const message = JSON.parse(data) as ConsoleState | ConsoleEvent;
      if (message.type === "state") {
        this.linkUp();
        this.update({ state: message });
      }
      if (message.type === "event") this.addToLog(message);
    };

    // Also called when a connection attempt fails.
    socket.onclose = () => {
      this.linkDown();
      setTimeout(() => this.connect(), this.retryMs);
      this.retryMs = Math.min(this.retryMs * 2, MAX_RETRY_MS);
    };
  }

  private linkUp(): void {
    clearTimeout(this.silenceTimer);
    this.silenceTimer = setTimeout(() => this.linkDown(), SILENCE_MS);
    if (this.linked) return;
    this.linked = true;
    this.log("LINK", "Console connected");
  }

  private linkDown(): void {
    clearTimeout(this.silenceTimer);
    if (!this.linked) return;
    this.linked = false;
    this.update({ state: withLinkLost(this.snapshot.state) });
    this.log("LINK", DISCONNECTED);
  }

  private log(kind: string, text: string): void {
    this.addToLog({ type: "event", t: Date.now() / 1000, kind, text });
  }

  private addToLog(event: ConsoleEvent): void {
    this.update({ log: [event, ...this.snapshot.log].slice(0, MAX_LOG_ENTRIES) });
  }

  private update(change: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...change };
    for (const listener of this.listeners) listener();
  }
}
