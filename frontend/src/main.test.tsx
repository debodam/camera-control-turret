import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

const created = vi.hoisted(() => vi.fn());

vi.mock("./data/mockSource", async (importOriginal) => {
  const { MockSource } = await importOriginal<typeof import("./data/mockSource")>();
  return {
    MockSource: class extends MockSource {
      constructor() {
        super();
        created();
      }
    },
  };
});

test("the app creates its data source once, however often the view switches", async () => {
  window.history.replaceState(null, "", "/?source=mock");
  document.body.innerHTML = '<div id="root"></div>';
  await import("./main");
  const user = userEvent.setup();
  for (let i = 0; i < 3; i++) {
    await user.click(await screen.findByRole("button", { name: "Focus view" }));
    await user.click(await screen.findByRole("button", { name: "Back to console" }));
    await waitFor(() => screen.getByRole("button", { name: "Focus view" }));
  }
  expect(created).toHaveBeenCalledTimes(1);
});
