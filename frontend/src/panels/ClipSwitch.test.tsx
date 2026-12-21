import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../layout/App";
import { LiveSource } from "../data/liveSource";
import { MockSource } from "../data/mockSource";
import {
  NOTHING_CONNECTED,
  type Command,
  type ConsoleSource,
  type ConsoleState,
} from "../data/source";

const user = userEvent.setup();

function state(source: "camera" | "clip"): ConsoleState {
  return {
    ...NOTHING_CONNECTED,
    links: { ...NOTHING_CONNECTED.links, backend: "OK", cam: "OK" },
    cam: { fps: 29.8, name: source === "clip" ? "Clip" : "iPhone", hfov: 108, source },
  };
}

let sent: Command[];
let setSource: (source: "camera" | "clip") => void;

/** A console whose source can change mode, and whose clips are `clips`. */
function open(mode: "camera" | "clip", clips: string[] = ["a.mov", "b.mp4", "c.MOV"]) {
  let snapshot = { state: state(mode), log: [] };
  let notify = () => {};
  const source: ConsoleSource = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      notify = listener;
      return () => {};
    },
    send: (command) => sent.push(command),
    listClips: async () => clips,
  };
  setSource = (next) =>
    act(() => {
      snapshot = { state: state(next), log: [] };
      notify();
    });
  return render(<App source={source} />);
}

const switchButton = () =>
  within(document.querySelector(".control-row")!).getByRole("button", {
    name: /Test clip|Back to live/,
  });
const menu = () => screen.queryByRole("menu", { name: "Test clips" });
const items = () => within(menu()!).getAllByRole("menuitem");
const badges = () => [...document.querySelectorAll(".mode-clip")].map((badge) => badge.textContent);

beforeEach(() => {
  sent = [];
  window.history.pushState(null, "", "/");
});
afterEach(cleanup);

test("live mode looks exactly as before: normal CAM chip, no CLIP anywhere", async () => {
  open("camera");
  expect(switchButton().textContent).toBe("Test clip");
  expect(switchButton().getAttribute("aria-haspopup")).toBe("menu");
  const chip = [...document.querySelectorAll(".chip")][0];
  expect([chip.textContent, chip.className]).toEqual(["CAM OK 30 FPS", "chip mono chip-ok"]);
  expect(document.querySelector(".chip-warn, .mode-clip")).toBeNull();
  expect(document.body.textContent).not.toMatch(/CLIP/);
  await user.keyboard("f");
  expect(document.querySelector(".chip-warn, .mode-clip")).toBeNull();
  expect(document.body.textContent).not.toMatch(/CLIP/);
});

test("the control row gains one button, after Snapshot", () => {
  open("camera");
  const buttons = within(document.querySelector(".control-row")!).getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual([
    "Start sweep",
    "Recentre",
    "Record",
    "Snapshot",
    "Test clip",
  ]);
  expect(switchButton().className).toBe("button");
});

test("Test clip opens a menu of the clips above the button, focused on the first", async () => {
  open("camera");
  expect(menu()).toBeNull();
  await user.click(switchButton());
  await waitFor(() => expect(menu()).toBeTruthy());
  expect(items().map((item) => item.textContent)).toEqual(["a.mov", "b.mp4", "c.MOV"]);
  expect(switchButton().getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(items()[0]);
  expect(document.querySelector(".clip-switch")!.contains(menu())).toBe(true);
});

test("clicking a clip switches to it and closes the menu", async () => {
  open("camera");
  await user.click(switchButton());
  await user.click(await screen.findByRole("menuitem", { name: "b.mp4" }));
  expect(sent).toEqual([{ type: "source", mode: "clip", clip: "b.mp4" }]);
  expect(menu()).toBeNull();
});

test("arrow keys move through the clips, wrapping, and Enter picks one", async () => {
  open("camera");
  switchButton().focus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(document.activeElement).toBe(items()[0]));
  await user.keyboard("{ArrowDown}");
  expect(document.activeElement).toBe(items()[1]);
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(document.activeElement).toBe(items()[0]);
  await user.keyboard("{ArrowUp}");
  expect(document.activeElement).toBe(items()[2]);
  await user.keyboard("{Home}");
  expect(document.activeElement).toBe(items()[0]);
  await user.keyboard("{End}{Enter}");
  expect(sent).toEqual([{ type: "source", mode: "clip", clip: "c.MOV" }]);
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(switchButton());
});

test("Esc closes the menu, switches nothing and returns focus to the button", async () => {
  open("camera");
  await user.click(switchButton());
  await waitFor(() => expect(menu()).toBeTruthy());
  await user.keyboard("{Escape}");
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(switchButton());
  expect(sent).toEqual([]);
});

test("a click outside, or on the button again, closes the menu", async () => {
  open("camera");
  await user.click(switchButton());
  await waitFor(() => expect(menu()).toBeTruthy());
  await user.click(screen.getByText("PANORAMA"));
  expect(menu()).toBeNull();
  await user.click(switchButton());
  await waitFor(() => expect(menu()).toBeTruthy());
  await user.click(switchButton());
  expect(menu()).toBeNull();
  expect(sent).toEqual([]);
});

test("keys in the menu never reach the console's shortcuts", async () => {
  open("camera");
  await user.click(switchButton());
  await waitFor(() => expect(menu()).toBeTruthy());
  await user.keyboard("fz+");
  expect(screen.queryByRole("button", { name: "Back to console" })).toBeNull();
  expect(sent).toEqual([]);
});

test("with no clips, the menu has one disabled line that does nothing", async () => {
  open("camera", []);
  await user.click(switchButton());
  await waitFor(() => expect(menu()).toBeTruthy());
  expect(items().map((item) => [item.textContent, item.getAttribute("aria-disabled")])).toEqual([
    ["No clips in backend/clips", "true"],
  ]);
  expect(document.activeElement).toBe(items()[0]);
  await user.keyboard("{Enter}");
  await user.click(items()[0]);
  expect(sent).toEqual([]);
  expect(menu()).toBeTruthy();
});

test("clip mode: WARN CAM chip, CLIP badge under the camera label, Back to live", async () => {
  open("clip");
  const chip = [...document.querySelectorAll(".chip")][0];
  expect([chip.textContent, chip.className]).toEqual(["CAM CLIP 30 FPS", "chip mono chip-warn"]);
  const topLeft = document.querySelector(".feed-hud .hud-top-left")!;
  expect([...topLeft.children].map((child) => child.textContent)).toEqual([
    "CAM 01 / Clip",
    "DAY",
    "CLIP",
  ]);
  expect(badges()).toEqual(["CLIP"]);
  expect(switchButton().textContent).toBe("Back to live");
  expect(switchButton().getAttribute("aria-haspopup")).toBeNull();
  await user.click(switchButton());
  expect(sent).toEqual([{ type: "source", mode: "camera" }]);
  expect(menu()).toBeNull();
});

test("clip mode in focus view: the same chip and badge", async () => {
  open("clip");
  await user.keyboard("f");
  const chip = document.querySelector(".focus-view .chip")!;
  expect([chip.textContent, chip.className]).toEqual(["CAM CLIP 30 FPS", "chip mono chip-warn"]);
  const corner = document.querySelector(".focus-view .hud-bottom-right .hud-row")!;
  expect([...corner.querySelectorAll(".hud-item")].map((badge) => badge.textContent)).toEqual([
    "CLIP",
    "DAY",
  ]);
});

test("hiding the HUD never hides the CLIP badge, in either view", async () => {
  open("clip");
  await user.keyboard("h");
  expect(document.querySelector(".chip-warn")).toBeTruthy(); // the top bar chip stays
  expect(badges()).toEqual(["CLIP"]);
  await user.keyboard("f");
  expect(badges()).toEqual(["CLIP"]);
});

test("the button, chip and badge follow the source as it switches", async () => {
  open("camera");
  setSource("clip");
  expect(switchButton().textContent).toBe("Back to live");
  expect(badges()).toEqual(["CLIP"]);
  setSource("camera");
  expect(switchButton().textContent).toBe("Test clip");
  expect(badges()).toEqual([]);
  expect(document.querySelector(".chip-warn")).toBeNull();
});

test("a switch from elsewhere closes an open menu", async () => {
  open("camera");
  await user.click(switchButton());
  await waitFor(() => expect(menu()).toBeTruthy());
  setSource("clip");
  expect(menu()).toBeNull();
  setSource("camera");
  expect(menu()).toBeNull();
});

test("LiveSource lists clips from /api/clips, and nothing when it can't", async () => {
  vi.stubGlobal(
    "WebSocket",
    class {
      close() {}
    },
  );
  const live = new LiveSource();
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  fetch.mockResolvedValueOnce(new Response(JSON.stringify({ clips: ["a.mov"] })));
  expect(await live.listClips()).toEqual(["a.mov"]);
  expect(fetch).toHaveBeenCalledWith("/api/clips");
  fetch.mockResolvedValueOnce(new Response("", { status: 403 }));
  expect(await live.listClips()).toEqual([]);
  fetch.mockRejectedValueOnce(new TypeError("offline"));
  expect(await live.listClips()).toEqual([]);
  expect(await new MockSource().listClips()).toEqual([]);
  vi.unstubAllGlobals();
});
