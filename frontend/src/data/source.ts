/** The state snapshot the backend sends. See "Message contract" in docs/BUILD_SPEC.md. */
export interface ConsoleState {
  type: "state";
  t: number;
  links: {
    backend: string;
    cam: string;
    turret: string;
    sdr: string;
    adsb: string;
    input: string;
  };
  /** `hfov`: horizontal field of view in degrees at 1x. Null until the backend sends it. */
  cam: { fps: number; name: string | null; hfov: number | null };
  zoom: {
    level: number;
    target: number;
    base: number;
    max: number;
    ads: boolean;
    kind: "DIGITAL" | "CAMERA";
  };
  turret: {
    pan: number;
    tilt: number;
    target_pan: number;
    target_tilt: number;
    slew: number;
    limits: { pan: [number, number]; tilt: [number, number] };
  };
  latency_ms: number | null;
  mode: "DAY" | "NIGHT";
  recording: boolean;
}

/** Something that happened, as the backend sends it. `t` is in seconds. */
export interface ConsoleEvent {
  type: "event";
  t: number;
  kind: string;
  text: string;
}

/** `links.backend` while there is no link to the backend. */
export const LINK_LOST = "LOST";

/** The event text for losing the backend. */
export const DISCONNECTED = "Console disconnected";

/** The state before anything has connected. */
export const NOTHING_CONNECTED: ConsoleState = {
  type: "state",
  t: 0,
  links: {
    backend: "OFF",
    cam: "OFF",
    turret: "OFF",
    sdr: "OFF",
    adsb: "OFF",
    input: "KEYBOARD",
  },
  cam: { fps: 0, name: null, hfov: null },
  zoom: { level: 1, target: 1, base: 1, max: 4, ads: false, kind: "DIGITAL" },
  turret: {
    pan: 0,
    tilt: 0,
    target_pan: 0,
    target_tilt: 0,
    slew: 0,
    limits: { pan: [-20, 20], tilt: [-11, 11] },
  },
  latency_ms: null,
  mode: "DAY",
  recording: false,
};

/** What a source provides at one moment. */
export interface Snapshot {
  state: ConsoleState;
  /** Newest first. */
  log: readonly ConsoleEvent[];
}

/** Where the console gets its data. Panels never know which source is active. */
export interface ConsoleSource {
  /** Returns the same object until something changes. */
  getSnapshot(): Snapshot;
  /** Calls the listener after each change. Returns a function that stops it. */
  subscribe(listener: () => void): () => void;
}
