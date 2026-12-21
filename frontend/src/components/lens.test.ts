import { expect, test } from "vitest";
import { effectiveHfov, focalPx, offsetPx } from "./lens";

test("the focal length in pixels: half the width over tan(HFOV / 2)", () => {
  expect(focalPx(970, 108)).toBeCloseTo(352.4, 1);
  expect(focalPx(2, 90)).toBeCloseTo(1, 10);
});

test("a 30° mark on the 108° lens at 970 px is 203.4 px out, not 270", () => {
  expect(offsetPx(30, 970, 108)).toBeCloseTo(203.4, 1);
  expect((30 * 970) / 108).toBeCloseTo(269.4, 1); // the old linear formula
});

test("108° at 4x is 38.0°, not 27°", () => {
  expect(effectiveHfov(108, 4)).toBeCloseTo(38.0, 1);
  expect(effectiveHfov(108, 2)).toBeCloseTo(69.1, 1);
});

test("level 1 is no zoom", () => {
  expect(effectiveHfov(108, 1)).toBe(108);
  expect(offsetPx(17, 970, effectiveHfov(108, 1))).toBe(offsetPx(17, 970, 108));
});

test("left and right are mirror images, and the edge of the picture is half its width", () => {
  for (const angle of [1, 10, 30, 50]) {
    expect(offsetPx(-angle, 970, 108)).toBeCloseTo(-offsetPx(angle, 970, 108), 10);
  }
  expect(offsetPx(54, 970, 108)).toBeCloseTo(485, 6);
  expect(offsetPx(19, 970, effectiveHfov(108, 4))).toBeCloseTo(485, 0);
});

test("digital zoom multiplies the focal length by the level", () => {
  expect(focalPx(970, effectiveHfov(108, 4))).toBeCloseTo(4 * focalPx(970, 108), 6);
});
