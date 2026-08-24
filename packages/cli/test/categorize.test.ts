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

test("cache is scoped per scales object (config identity)", () => {
  // compound property: categorization depends on which scales the config has
  const configA = { scales: { color: ["red"], space: [] } };
  const configB = { scales: { color: [], space: [] } };
  expect(categorize("box-shadow", "red", configA)).toBe("color");
  // same property:value against a config without the scale must not hit config A's cache
  expect(categorize("box-shadow", "red", configB)).toBe(undefined);
  // repeated calls on the same config still hit the cache
  expect(categorize("box-shadow", "red", configA)).toBe("color");
});
