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
  // width, HFOV, zoom, step, first mark in px
  [972, 69, 1, 5, 70.43],
  [1440, 69, 1, 5, 104.35],
  [1920, 69, 1, 5, 139.13],
  [972, 69, 2, 5, 140.87],
  [812, 69, 1, 10, 117.68],
  [972, 120, 1, 10, 81],
  [1440, 20, 1, 1, 72],
])("width %d at HFOV %d and %dx: step %d", (width, hfov, zoom, step, first) => {
  const result = stadia(width, hfov, zoom)!;
  expect(result.step).toBe(step);
  expect(result.marks.map((m) => m.deg)).toEqual([step, 2 * step, 3 * step]);
  expect(result.marks[0].px).toBeCloseTo(first, 1);
  expect(result.marks[0].px).toBeGreaterThanOrEqual(62);
  // The next smaller step would crowd the arms.
  const smaller = [1, 2, 5, 10, 15].filter((s) => s < step).pop();
  if (smaller) expect((smaller * width * zoom) / hfov).toBeLessThan(62);
});

test("no step fits: no marks rather than crowded ones", () => {
  expect(stadia(200, 69)).toBeNull();
});

function drawAt(width: number, height: number, hfov: number | null) {
  vi.spyOn(SVGElement.prototype, "getBoundingClientRect").mockReturnValue({ width, height } as DOMRect);
  render(<Reticle hfov={hfov} />);
  return [...document.querySelectorAll(".reticle-labels text")].map((t) => t.textContent);
}

test("labels each side with three multiples of the step", () => {
  expect(drawAt(972, 547, 69)).toEqual([
    ...["5°", "5°", "10°", "10°", "15°", "15°"],
    ...["5°", "5°", "10°", "10°", "15°", "15°"],
  ]);
  expect(document.querySelectorAll(".reticle-halo path")).toHaveLength(2);
  expect(document.querySelectorAll(".reticle-lines path")).toHaveLength(2);
});

test("drops marks that would fall off the feed", () => {
  // 812 x 120: every mark across fits (the 3rd is 353 px out, inside 406 px), but none
  // fits vertically within 60 px of the centre.
  expect(drawAt(812, 120, 69)).toEqual(["10°", "10°", "20°", "20°", "30°", "30°"]);
});

test("without an HFOV, the arms and brackets still draw but no marks", () => {
  expect(drawAt(972, 547, null)).toEqual([]);
  expect(document.querySelector(".reticle-lines .reticle-arm")).toBeTruthy();
});

test("the feed HUD passes cam.hfov from state to the reticle", () => {
  const state = {
    ...NOTHING_CONNECTED,
    links: { ...NOTHING_CONNECTED.links, cam: "OK" },
    cam: { fps: 30, name: "iPhone", hfov: 120 },
  };
  vi.spyOn(SVGElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 972,
    height: 547,
  } as DOMRect);
  render(<FeedHud state={state} />);
  expect(document.querySelector(".reticle-labels text")?.textContent).toBe("10°");
});
