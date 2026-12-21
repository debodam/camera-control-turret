import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { NOTHING_CONNECTED, type ConsoleState } from "../data/source";
import { App } from "./App";

const { links, turret } = NOTHING_CONNECTED;

function open(url: string, change: Partial<ConsoleState> = {}) {
  window.history.replaceState(null, "", url);
  const snapshot = { state: { ...NOTHING_CONNECTED, ...change }, log: [] };
  render(
    <App
      source={{
        getSnapshot: () => snapshot,
        subscribe: () => () => {},
        send: () => {},
        listClips: async () => [],
      }}
    />,
  );
}
afterEach(cleanup);

const hud = () => document.querySelector(".feed-hud");
const pressH = () => fireEvent.keyDown(window, { key: "h" });
const brightHeading = () => document.querySelector(".heading-ticks .current");

test("the feed HUD reads its values from state", () => {
  open("/", {
    links: { ...links, cam: "OK" },
    cam: { fps: 30, name: "Osmo Pocket 3", hfov: 69, source: "camera" },
    zoom: { ...NOTHING_CONNECTED.zoom, lens: 2, kind: "CAMERA" },
    turret: { ...turret, pan: 12.4, tilt: -4, slew: 38.2 },
    latency_ms: 41.3,
    mode: "NIGHT",
  });
  for (const part of [
    "CAM 01 / Osmo Pocket 3",
    "NIGHT",
    "+20+10-04 ◂-10-20",
    "PAN +012.4°TILT -004.0°SLEW 38°/sZOOM 2.0x CAMERA",
    "LATENCY CMD→MOVE 41 ms",
  ]) {
    expect(hud()?.textContent).toContain(part);
  }
  expect(hud()?.querySelector(".reticle")).toBeTruthy();
});

test("with nothing connected, the HUD has no reticle, camera name or latency", () => {
  open("/");
  expect(hud()?.querySelector(".reticle")).toBeNull();
  expect(hud()?.querySelector(".camera-label")?.textContent).toBe("CAM 01");
  expect(hud()?.textContent).toContain("LATENCY CMD→MOVE --");
});

test.each([
  [0, "N", 0],
  [12.4, "N", -0.413],
  [20, "030", 0.333],
  [-20, "330", -0.333],
])("at pan %d the tape highlights %s", (pan, label, offset) => {
  open("/", { turret: { ...turret, pan } });
  const tick = brightHeading() as HTMLElement;
  expect(tick.textContent).toBe(label);
  expect(Number(tick.style.getPropertyValue("--offset"))).toBeCloseTo(offset, 3);
});

test.each([
  [-0.4, "+00 ◂"],
  [11, "+11 ◂"],
  [-11, "-11 ◂"],
])("at tilt %d the ladder shows %s", (tilt, label) => {
  open("/", { turret: { ...turret, tilt } });
  expect(document.querySelector(".tilt-ladder .current")?.textContent).toBe(label);
});

test("H hides and shows the HUD, but never NO SIGNAL or the Focus view button", () => {
  open("/");
  pressH();
  expect(hud()).toBeNull();
  expect(screen.getByText("NO SIGNAL")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Focus view" })).toBeTruthy();
  fireEvent.keyDown(window, { key: "h", repeat: true });
  expect(hud()).toBeNull();
  pressH();
  expect(hud()).toBeTruthy();
});

test("in focus view, H leaves only the LINK LOST warning and the way back", () => {
  open("/?view=focus", { links: { ...links, backend: "LOST" } });
  expect(screen.getByRole("main").textContent).toContain("PAN");
  pressH();
  expect(screen.getByRole("main").textContent).toBe("NO SIGNALLINK LOSTBack to console");
  fireEvent.keyDown(window, { key: "f" });
  pressH();
  expect(screen.getByRole("main").textContent).toContain("PAN");
});

test("H does nothing while typing", () => {
  open("/");
  const input = document.body.appendChild(document.createElement("input"));
  fireEvent.keyDown(input, { key: "h" });
  expect(hud()).toBeTruthy();
  input.remove();
});
