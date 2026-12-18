import { expect, test } from "vitest";

const sources = import.meta.glob<string>(["/src/**/*.{ts,tsx,css}", "!/src/**/*.test.*"], {
  query: "?raw",
  import: "default",
  eager: true,
});

test("no colours outside tokens.css", () => {
  const offenders = Object.entries(sources)
    .filter(([path]) => !path.endsWith("/tokens.css"))
    .flatMap(([path, text]) =>
      (text.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/gi) ?? []).map((m) => `${path}: ${m}`),
    );
  expect(Object.keys(sources).length).toBeGreaterThan(10);
  expect(sources["/src/styles/console.css"]).not.toBe("");
  expect(offenders).toEqual([]);
});
