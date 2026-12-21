import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MockSource } from "../data/mockSource";
import { NOTHING_CONNECTED, type ConsoleSource, type ConsoleState } from "../data/source";
import { App } from "./App";

const user = userEvent.setup();

const expandButton = () => screen.queryByRole("button", { name: "Focus view" });
const backButton = () => screen.queryByRole("button", { name: "Back to console" });

/** Leaving by history.back() is asynchronous, so wait for the view. */
const consoleShown = () => waitFor(() => expect(expandButton()).toBeTruthy());

function open(url: string, source: ConsoleSource = new MockSource()) {
  window.history.pushState(null, "", url);
  return render(<App source={source} />);
}

function sourceOf(change: Partial<ConsoleState>): ConsoleSource {
  const snapshot = { state: { ...NOTHING_CONNECTED, ...change }, log: [] };
  return {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    send: () => {},
    listClips: async () => [],
  };
}

beforeEach(() => window.history.pushState(null, "", "/"));
afterEach(cleanup);

test("F enters and Esc leaves, moving keyboard focus each time", async () => {
  open("/");
  await user.keyboard("f");
  expect(expandButton()).toBeNull();
  expect(document.activeElement).toBe(backButton());
  expect(window.location.search).toBe("?view=focus");

  await user.keyboard("{Escape}");
  await consoleShown();
  expect(backButton()).toBeNull();
  expect(document.activeElement).toBe(expandButton());
  expect(window.location.search).toBe("");
});

test("the expand button enters and Back to console leaves", async () => {
  open("/");
  await user.click(expandButton()!);
  expect(document.activeElement).toBe(backButton());
  await user.click(backButton()!);
  await consoleShown();
  expect(document.activeElement).toBe(expandButton());
});

test("Esc does nothing in the console and F does nothing in focus view", async () => {
  open("/");
  const entries = window.history.length;
  await user.keyboard("{Escape}");
  expect(expandButton()).toBeTruthy();
  await user.keyboard("fff");
  expect(backButton()).toBeTruthy();
  expect(window.history.length).toBe(entries + 1);
});

test("F and Esc are ignored while typing", async () => {
  const { unmount } = open("/");
  const input = document.body.appendChild(document.createElement("input"));
  await user.click(input);
  await user.keyboard("f");
  expect(expandButton()).toBeTruthy();
  unmount();

  open("/?view=focus");
  await user.click(input);
  await user.keyboard("{Escape}");
  expect(backButton()).toBeTruthy();
  input.remove();
});

test("F with a modifier is left to the browser", async () => {
  open("/");
  await user.keyboard("{Meta>}f{/Meta}{Control>}f{/Control}");
  expect(expandButton()).toBeTruthy();
});

test("loading ?view=focus opens focus view, and leaving replaces that entry", async () => {
  open("/?a=1&view=focus&flag&b=x%20y#top");
  expect(backButton()).toBeTruthy();
  const entries = window.history.length;
  await user.keyboard("{Escape}");
  expect(expandButton()).toBeTruthy();
  expect(window.location.search + window.location.hash).toBe("?a=1&flag&b=x%20y#top");
  expect(window.history.length).toBe(entries);
});

test("other URL params survive entering and leaving", async () => {
  open("/?source=mock&flag&b=x%20y#top");
  await user.keyboard("f");
  expect(window.location.search + window.location.hash).toBe(
    "?source=mock&flag&b=x%20y&view=focus#top",
  );
  await user.keyboard("{Escape}");
  await consoleShown();
  expect(window.location.search + window.location.hash).toBe("?source=mock&flag&b=x%20y#top");
});

test("pressing Esc repeatedly goes back only once", async () => {
  open("/");
  const back = vi.spyOn(window.history, "back");
  for (let round = 1; round <= 2; round++) {
    await user.keyboard("f");
    const press = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    press();
    press();
    press();
    await consoleShown();
    expect(back).toHaveBeenCalledTimes(round);
  }
  back.mockRestore();
});

test("browser Back returns to the console", async () => {
  open("/");
  await user.keyboard("f");
  window.history.back();
  await consoleShown();
  expect(document.activeElement).toBe(expandButton());
});

test("the source stays subscribed and the rail tab stays selected across switches", async () => {
  const unsubscribe = vi.fn();
  const mock = new MockSource();
  const subscribe = vi.fn(() => unsubscribe);
  open("/", {
    getSnapshot: () => mock.getSnapshot(),
    subscribe,
    send: () => {},
    listClips: async () => [],
  });

  await user.click(screen.getByRole("button", { name: "THERMAL" }));
  for (let i = 0; i < 3; i++) {
    await user.keyboard("f");
    expect(backButton()).toBeTruthy();
    await user.keyboard("{Escape}");
    await consoleShown();
  }
  expect(subscribe).toHaveBeenCalledTimes(1);
  expect(unsubscribe).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "THERMAL" }).getAttribute("aria-pressed")).toBe("true");
});

test("shows mock values, with no reticle while there is no video", () => {
  open("/?view=focus");
  const text = screen.getByRole("main").textContent;
  for (const part of [
    "NO SIGNAL",
    "MISSION CONSOLE",
    "CAM OFF",
    "TURRET OFF",
    "0.0 FPS",
    "PAN +000.0°",
    "TILT +000.0°",
    "ZOOM 1.0x DIGITAL",
    "DAY",
  ]) {
    expect(text).toContain(part);
  }
  expect(text).toMatch(/\d\d:\d\d:\d\d/);
  expect(document.querySelector(".reticle")).toBeNull();
});

test("reads its values from state, with the reticle when the camera is live", () => {
  const { links, turret } = NOTHING_CONNECTED;
  open(
    "/?view=focus",
    sourceOf({
      links: { ...links, cam: "OK" },
      cam: { fps: 29.8, name: "", hfov: 69, source: "camera" },
      turret: { ...turret, pan: 12.4, tilt: -4 },
      mode: "NIGHT",
    }),
  );
  const text = screen.getByRole("main").textContent;
  for (const part of ["29.8 FPS", "PAN +012.4°", "TILT -004.0°", "NIGHT"]) {
    expect(text).toContain(part);
  }
  expect(text).not.toContain("NO SIGNAL");
  expect(document.querySelector(".reticle")).toBeTruthy();
});
