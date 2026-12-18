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
  cam: { fps: number; name: string; zoom: number };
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

/** Where the console gets its state. Panels never know which source is active. */
export interface ConsoleSource {
  getState(): ConsoleState;
  /** Calls the listener after each new state. Returns a function that stops it. */
  subscribe(listener: () => void): () => void;
}
