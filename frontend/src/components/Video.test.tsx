import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { LINK_LOST, NOTHING_CONNECTED, type ConsoleSource, type Snapshot } from "../data/source";
import { App } from "../layout/App";

/** A source whose links and FPS the test can change. */
function fakeSource() {
  let snapshot: Snapshot = { state: NOTHING_CONNECTED, log: [] };
  let notify = () => {};
  const source: ConsoleSource = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      notify = listener;
      return () => {};
    },
    send: () => {},
    listClips: async () => [],
  };
  const set = (links: { backend?: string; cam: string }, fps = 0) =>
    act(() => {
      const state = NOTHING_CONNECTED;
      snapshot = {
        state: {
          ...state,
          links: { ...state.links, backend: "OK", ...links },
          cam: { ...state.cam, fps },
        },
        log: [],
      };
      notify();
    });
  return { source, set };
}

const video = () => screen.queryByRole("img", { name: "Live video" });
const camChip = () =>
  [...document.querySelectorAll(".chip")].find((chip) => chip.textContent?.startsWith("CAM"));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test.each(["/", "/?view=focus"])("%s shows video only while link and camera are OK", (url) => {
  window.history.replaceState(null, "", url);
  const { source, set } = fakeSource();
  render(<App source={source} />);
  expect(video()).toBeNull();

  set({ cam: "OK" }, 29.8);
  const first = video()!;
  const firstUrl = first.getAttribute("src");
  expect(first.getAttribute("crossorigin")).toBe("anonymous");
  expect(firstUrl).toMatch(/^\/video\.mjpg\?t=\d+$/);
  expect(screen.queryByText("NO SIGNAL")).toBeNull();

  set({ cam: "OK" }, 30.2);
  expect(video()).toBe(first);
  expect(first.getAttribute("src")).toBe(firstUrl);

  for (const links of [{ cam: "LOST" }, { backend: LINK_LOST, cam: "OFF" }]) {
    set(links);
    expect(video()).toBeNull();
    expect(first.hasAttribute("src")).toBe(false);
    expect(screen.getByText("NO SIGNAL")).toBeTruthy();
  }

  vi.advanceTimersByTime(1);
  set({ cam: "OK" }, 30);
  expect(video()!.getAttribute("src")).not.toBe(firstUrl);
});

test.each(["/", "/?view=focus"])("%s shows the camera's state in the CAM chip", (url) => {
  window.history.replaceState(null, "", url);
  const { source, set } = fakeSource();
  render(<App source={source} />);

  set({ cam: "OK" }, 29.8);
  expect(camChip()?.textContent).toBe("CAM OK 30 FPS");
  expect(camChip()?.className).toContain("chip-ok");

  set({ cam: "LOST" });
  expect(camChip()?.textContent).toBe("CAM LOST");
  expect(camChip()?.className).toContain("chip-err");
});
