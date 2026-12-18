import type { ConsoleSource, ConsoleState } from "./source";

const NOTHING_CONNECTED: ConsoleState = {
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
  cam: { fps: 0, name: "", zoom: 1 },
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

/** Runs the console without a backend. Nothing is connected, so its state never changes. */
export class MockSource implements ConsoleSource {
  getState(): ConsoleState {
    return NOTHING_CONNECTED;
  }

  subscribe(): () => void {
    return () => {};
  }
}
