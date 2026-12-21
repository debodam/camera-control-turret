import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { NOTHING_CONNECTED } from "../data/source";
import { FeedHud } from "./FeedHud";
import { Reticle } from "./Reticle";
import { stadia } from "./stadia";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each([
  // width, HFOV, digital zoom, step, marks in px (pinhole: f_px x tan(angle))
  [970, 108, 1, 10, [62.13, 128.25, 203.44]],
  [970, 108, 2, 10, [124.27, 256.51, 406.89]],
  [970, 108, 4, 5, [123.31, 248.53, 377.67]],
  [1440, 108, 1, 10, [92.24, 190.4, 302.02]],
  [1440, 108, 2, 5, [91.53, 184.48, 280.33]],
  [1920, 108, 1, 10, [122.98, 253.86, 402.69]],
  [972, 69, 2, 5, [123.73, 249.37, 378.95]],
  [1440, 20, 1, 1, [71.27, 142.59, 214]],
])("width %d at HFOV %d and %dx: step %d", (width, hfov, zoom, step, px) => {
  const result = stadia(width, hfov, zoom)!;
  expect(result.step).toBe(step);
  expect(result.marks.map((m) => m.deg)).toEqual([step, 2 * step, 3 * step]);
  result.marks.forEach((mark, i) => expect(mark.px).toBeCloseTo(px[i], 1));
  // The next smaller step's first mark would crowd the arms.
  const smaller = [1, 2, 5, 10, 15].filter((s) => s < step).pop();
  if (smaller) {
    const f = result.marks[0].px / Math.tan((step * Math.PI) / 180);
    expect(f * Math.tan((smaller * Math.PI) / 180)).toBeLessThan(62);
  }
});

test("no step fits: no marks rather than crowded ones", () => {
  expect(stadia(200, 69)).toBeNull();
});

function drawAt(width: number, height: number, hfov: number | null, zoom = 1) {
  vi.spyOn(SVGElement.prototype, "getBoundingClientRect").mockReturnValue({ width, height } as DOMRect);
  render(<Reticle hfov={hfov} zoom={zoom} />);
  return [...document.querySelectorAll(".reticle-labels text")].map((t) => t.textContent);
}

const ACROSS = ["10°", "10°", "20°", "20°", "30°", "30°"];

test("labels each side with three multiples of the step", () => {
  expect(drawAt(970, 545, 108)).toEqual([...ACROSS, ...ACROSS]);
  expect(document.querySelectorAll(".reticle-halo path")).toHaveLength(2);
  expect(document.querySelectorAll(".reticle-lines path")).toHaveLength(2);
});

test("at 2x the marks spread out, and the one off the feed goes", () => {
  // 10° 124 px, 20° 257 px, 30° 407 px out: all fit across, the 30° doesn't fit vertically.
  expect(drawAt(970, 545, 108, 2)).toEqual([...ACROSS, "10°", "10°", "20°", "20°"]);
});

test("drops a mark whose label wouldn't fit inside the feed", () => {
  // The 30° tick is 203.4 px out, inside 205 px, but its label reaches 208.9 px.
  expect(drawAt(970, 410, 108)).toEqual([...ACROSS, "10°", "10°", "20°", "20°"]);
});

test("without an HFOV, the arms and brackets still draw but no marks", () => {
  expect(drawAt(972, 547, null)).toEqual([]);
  expect(document.querySelector(".reticle-lines .reticle-arm")).toBeTruthy();
});

test("the feed HUD passes cam.hfov from state to the reticle", () => {
  const state = {
    ...NOTHING_CONNECTED,
    links: { ...NOTHING_CONNECTED.links, cam: "OK" },
    cam: { fps: 30, name: "iPhone", hfov: 120, source: "camera" as const },
  };
  vi.spyOn(SVGElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 972,
    height: 547,
  } as DOMRect);
  render(<FeedHud state={state} />);
  // f_px = 280.6: 10° would be 49 px out, so 15° (75 px).
  expect(document.querySelector(".reticle-labels text")?.textContent).toBe("15°");
});
