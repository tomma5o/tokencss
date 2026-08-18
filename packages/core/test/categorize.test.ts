import { expect, test } from "vitest";
import { categorize } from "../src/categorize";

test("composite values 1", () => {
  const result = categorize("box-shadow", "red", {
    scales: { color: ["red"], space: ["sm", "md", "lg"], shadow: [] },
  });
  expect(result).toBe("color");
});
test("composite values 2", () => {
  const result = categorize("width", "full", {
    scales: { width: ["full", "screen"], size: ["full", "sm", "md", "lg"] },
  });
  expect(result).toBe("width");
});
test("css vars", () => {
  const result = categorize("--m", "lg", { scales: { space: ["sm", "md", "lg"] } });
  expect(result).toBe("space");
});
test("size", () => {
  const result = categorize("width", "lg", {
    scales: { width: [], size: ["sm", "md", "lg"], space: ["sm", "md", "lg"] },
  });
  expect(result).toBe("size");
});
