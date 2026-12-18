import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../layout/App";
import { createSource } from "./createSource";
import { LiveSource } from "./liveSource";
import { MockSource } from "./mockSource";
import { NOTHING_CONNECTED, type ConsoleState } from "./source";

class FakeWebSocket {
  static all: FakeWebSocket[] = [];
  static get last() {
    return FakeWebSocket.all[FakeWebSocket.all.length - 1];
  }
  onopen = () => {};
  onclose = () => {};
  onmessage = (_: { data: string }) => void _;
  constructor(readonly url: string) {
    FakeWebSocket.all.push(this);
  }
  open() {
    act(() => this.onopen());
  }
  drop() {
    act(() => this.onclose());
  }
  send(message: object) {
    act(() => this.onmessage({ data: JSON.stringify(message) }));
  }
}

const CONNECTED: ConsoleState = {
  ...NOTHING_CONNECTED,
  links: { ...NOTHING_CONNECTED.links, backend: "OK" },
};

const chips = () => [...document.querySelectorAll(".chip")].map((chip) => chip.textContent);
const ALL_OFF = ["CAM OFF", "TURRET OFF", "SDR OFF", "ADS-B OFF", "INPUT OFF"];
const ALL_LIVE = [...ALL_OFF.slice(0, 4), "INPUT KEYBOARD"];

/** Log lines without their times, newest first. */
const logLines = () =>
  within(screen.getByRole("region", { name: "EVENT LOG" }))
    .queryAllByRole("listitem")
    .map((item) => [...item.children].slice(1).map((part) => part.textContent));

beforeEach(() => {
  FakeWebSocket.all = [];
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeWebSocket);
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("connects to /ws on the page's own address", () => {
  new LiveSource();
  expect(FakeWebSocket.last.url).toBe(`ws://${window.location.host}/ws`);
});

test("shows LINK LOST until the first state arrives", () => {
  render(<App source={new LiveSource()} />);
  expect(chips()).toEqual(["LINK LOST", ...ALL_OFF]);
  expect(logLines()).toEqual([["SESSION", "Session started"]]);

  FakeWebSocket.last.open();
  expect(chips()).toEqual(["LINK LOST", ...ALL_OFF]);
  expect(logLines()[0]).toEqual(["LINK", "Console connected"]);

  FakeWebSocket.last.send(CONNECTED);
  expect(chips()).toEqual(ALL_LIVE);
});

test("a drop shows LINK LOST and is logged once, then the console recovers", () => {
  render(<App source={new LiveSource()} />);
  FakeWebSocket.last.open();
  FakeWebSocket.last.send({ ...CONNECTED, links: { ...CONNECTED.links, cam: "OK" } });
  expect(chips()).toContain("CAM OK 0 FPS");

  FakeWebSocket.last.drop();
  expect(chips()).toEqual(["LINK LOST", ...ALL_OFF]);
  expect(document.querySelector(".chip")?.className).toContain("chip-err");
  expect(screen.getByText("NO SIGNAL")).toBeTruthy();

  for (let i = 0; i < 4; i++) {
    act(() => vi.advanceTimersByTime(5000));
    FakeWebSocket.last.drop();
  }
  const lost = [
    ["LINK", "Console disconnected"],
    ["LINK", "Console connected"],
    ["SESSION", "Session started"],
  ];
  expect(logLines()).toEqual(lost);
  expect(document.querySelectorAll(".log-kind-err")).toHaveLength(1);

  act(() => vi.advanceTimersByTime(5000));
  FakeWebSocket.last.open();
  FakeWebSocket.last.send(CONNECTED);
  expect(chips()).toEqual(ALL_LIVE);
  expect(logLines()).toEqual([["LINK", "Console connected"], ...lost]);
});

test("a silent backend counts as lost after 1 s, and recovers on the next state", () => {
  render(<App source={new LiveSource()} />);
  FakeWebSocket.last.open();
  for (let i = 0; i < 30; i++) {
    FakeWebSocket.last.send(CONNECTED);
    act(() => vi.advanceTimersByTime(999));
  }
  expect(chips()).toEqual(ALL_LIVE);

  act(() => vi.advanceTimersByTime(1));
  expect(chips()).toEqual(["LINK LOST", ...ALL_OFF]);
  expect(screen.getByText("NO SIGNAL")).toBeTruthy();

  act(() => vi.advanceTimersByTime(60_000));
  FakeWebSocket.last.send({ type: "event", t: 0, kind: "CAM", text: "Not a state" });
  expect(chips()).toContain("LINK LOST");

  FakeWebSocket.last.send(CONNECTED);
  expect(chips()).toEqual(ALL_LIVE);
  expect(FakeWebSocket.all).toHaveLength(1);
  expect(logLines()).toEqual([
    ["LINK", "Console connected"],
    ["CAM", "Not a state"],
    ["LINK", "Console disconnected"],
    ["LINK", "Console connected"],
    ["SESSION", "Session started"],
  ]);
});

test("a backend that goes silent and then drops is logged once", () => {
  render(<App source={new LiveSource()} />);
  FakeWebSocket.last.open();
  FakeWebSocket.last.send(CONNECTED);
  act(() => vi.advanceTimersByTime(1000));
  FakeWebSocket.last.drop();
  expect(logLines().filter(([, text]) => text === "Console disconnected")).toHaveLength(1);
  act(() => vi.advanceTimersByTime(500));
  expect(FakeWebSocket.all).toHaveLength(2);
});

test("focus view shows LINK LOST too, with no crosshair", () => {
  window.history.replaceState(null, "", "/?view=focus");
  render(<App source={new LiveSource()} />);
  FakeWebSocket.last.open();
  FakeWebSocket.last.send({ ...CONNECTED, links: { ...CONNECTED.links, cam: "OK" } });
  expect(chips()).toEqual(["CAM OK 0 FPS", "TURRET OFF"]);
  expect(document.querySelector(".crosshair")).toBeTruthy();

  FakeWebSocket.last.drop();
  expect(chips()).toEqual(["LINK LOST", "CAM OFF", "TURRET OFF"]);
  expect(screen.getByText("NO SIGNAL")).toBeTruthy();
  expect(document.querySelector(".crosshair")).toBeNull();
});

test("retries after 500, 1000, 2000, 4000, 5000, 5000 ms, starting over after a success", () => {
  new LiveSource();
  const expectRetryAfter = (delay: number) => {
    const attempts = FakeWebSocket.all.length;
    FakeWebSocket.last.drop();
    vi.advanceTimersByTime(delay - 1);
    expect(FakeWebSocket.all).toHaveLength(attempts);
    vi.advanceTimersByTime(1);
    expect(FakeWebSocket.all).toHaveLength(attempts + 1);
  };
  [500, 1000, 2000, 4000, 5000, 5000].forEach(expectRetryAfter);
  FakeWebSocket.last.open();
  [500, 1000].forEach(expectRetryAfter);
});

test("backend events join the log, newest on top, keeping the last 200", () => {
  render(<App source={new LiveSource()} />);
  FakeWebSocket.last.open();
  const t = new Date(2026, 0, 2, 3, 4, 5).getTime() / 1000;
  for (let i = 1; i <= 250; i++) {
    FakeWebSocket.last.send({ type: "event", t, kind: "CAM", text: `Event ${i}` });
  }
  const lines = logLines();
  expect(lines).toHaveLength(200);
  expect(lines[0]).toEqual(["CAM", "Event 250"]);
  expect(lines[199]).toEqual(["CAM", "Event 51"]);
  expect(document.querySelector(".log li")?.firstChild?.textContent).toBe("03:04:05");
});

test.each([
  ["?source=mock", MockSource],
  ["?source=mock&view=focus", MockSource],
  ["?source=live", LiveSource],
  ["?view=focus&source=live", LiveSource],
  ["?source=other", LiveSource],
  ["", LiveSource],
])("%s picks the right source", (search, expected) => {
  window.history.replaceState(null, "", `/${search}`);
  expect(createSource(window.location.search)).toBeInstanceOf(expected);
  expect(window.location.search).toBe(search);
});

test("the mock source leaves the log empty", () => {
  render(<App source={new MockSource()} />);
  expect(screen.getByText("No events yet")).toBeTruthy();
  expect(logLines()).toEqual([]);
  expect(chips()).toEqual(ALL_LIVE);
});
