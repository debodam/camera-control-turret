import type { ConsoleState } from "../data/source";
import { Chip } from "./Chip";

export function CamChip({ state }: { state: ConsoleState }) {
  const { cam } = state.links;
  if (cam === "OK") return <Chip level="ok">{`CAM OK ${Math.round(state.cam.fps)} FPS`}</Chip>;
  return <Chip level={cam === "LOST" ? "err" : "off"}>{`CAM ${cam}`}</Chip>;
}
