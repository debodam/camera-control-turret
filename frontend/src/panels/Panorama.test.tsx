import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { MockSource } from "../data/mockSource";
import { App } from "../layout/App";
import consoleCss from "../styles/console.css?raw";
import tokensCss from "../styles/tokens.css?raw";

const style = document.createElement("style");

beforeEach(() => {
  style.textContent = tokensCss + consoleCss;
  document.head.append(style);
});
afterEach(() => {
  cleanup();
  style.remove();
});

// jsdom has no layout, so this checks the rules that make the panorama grow, not its size.
test("the panorama is at least 129 px tall and takes the leftover height", () => {
  render(<App source={new MockSource()} />);
  const panorama = getComputedStyle(screen.getByRole("region", { name: "PANORAMA" }));
  expect(panorama.minHeight).toBe("var(--panorama-h)");
  const tokens = getComputedStyle(document.documentElement);
  expect(tokens.getPropertyValue("--panorama-h")).toBe("129px");
  expect(panorama.flexGrow).toBe("1");

  const column = getComputedStyle(screen.getByRole("main"));
  expect([column.display, column.flexDirection]).toEqual(["flex", "column"]);
  expect(getComputedStyle(screen.getByRole("region", { name: "Live feed" })).flexGrow).toBe("0");
});
