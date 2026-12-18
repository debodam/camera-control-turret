import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { MockSource } from "../data/mockSource";
import { App } from "./App";

beforeEach(() => {
  render(<App source={new MockSource()} />);
});
afterEach(cleanup);

const tabs = () => within(screen.getByRole("navigation")).getAllByRole("button");
const activeTabs = () =>
  tabs()
    .filter((tab) => tab.getAttribute("aria-pressed") === "true")
    .map((tab) => tab.textContent);

test("shows the five chips in order", () => {
  const chips = [...document.querySelectorAll(".chip")];
  expect(chips.map((chip) => [chip.textContent, chip.classList.contains("chip-off")])).toEqual([
    ["CAM OFF", true],
    ["TURRET OFF", true],
    ["SDR OFF", true],
    ["ADS-B OFF", true],
    ["INPUT KEYBOARD", false],
  ]);
});

test("clicking each rail tab makes it the only active tab", () => {
  expect(activeTabs()).toEqual(["LIVE"]);
  expect(tabs()).toHaveLength(6);
  for (const tab of tabs().reverse()) {
    fireEvent.click(tab);
    expect(activeTabs()).toEqual([tab.textContent]);
  }
});

test.each([
  ["TRACKS", "Camera not connected"],
  ["RF / WATERFALL", "RTL-SDR not connected"],
  ["AIRSPACE", "ADS-B not connected"],
  ["PANORAMA", "Turret not connected"],
])("%s shows its empty state", (title, reason) => {
  const panel = within(screen.getByRole("region", { name: title }));
  expect(panel.getByText("NO SOURCE")).toBeTruthy();
  expect(panel.getByText(reason)).toBeTruthy();
});

test("the event log shows only No events yet", () => {
  const panel = within(screen.getByRole("region", { name: "EVENT LOG" }));
  expect(panel.getByText("No events yet")).toBeTruthy();
  expect(panel.queryByText("NO SOURCE")).toBeNull();
});

test("every panel header has an empty meta slot", () => {
  const headers = [...document.querySelectorAll(".panel-header")];
  expect(headers).toHaveLength(5);
  for (const header of headers) {
    expect(header.querySelector(".panel-meta")?.textContent).toBe("");
  }
});

test("the feed shows NO SIGNAL", () => {
  expect(within(screen.getByRole("region", { name: "Live feed" })).getByText("NO SIGNAL")).toBeTruthy();
});

test("the status line takes its limits from state", () => {
  expect(
    screen.getByText("OPERATOR IN CONTROL / SWEEP IDLE / LIMITS PAN ±20 TILT ±11"),
  ).toBeTruthy();
});
