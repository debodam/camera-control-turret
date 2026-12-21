import type { ConsoleState } from "../data/source";
import { Chip } from "./Chip";

/** A test clip shows as WARN, so it never looks like live footage (V2). */
export function CamChip({ state }: { state: ConsoleState }) {
  const { cam } = state.links;
  const fps = Math.round(state.cam.fps);
  if (cam === "OK") {
    const clip = state.cam.source === "clip";
    return <Chip level={clip ? "warn" : "ok"}>{`CAM ${clip ? "CLIP" : "OK"} ${fps} FPS`}</Chip>;
  }
  return <Chip level={cam === "LOST" ? "err" : "off"}>{`CAM ${cam}`}</Chip>;
}
