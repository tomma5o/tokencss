import { expect, test } from "vitest";
import { resolveToken, resolveTokens } from "../src/tokens";
import { serializeTokensToCSS } from "../src/css";

const config = {
  color: {
    $type: "color",
    red: { 5: { $value: "#ff0000" }, 6: { $value: "#fa5252" } },
  },
  brand: {
    $type: "color",
    primary: { $value: "{color.red.5}" },
  },
};

test("alias resolution does not mutate the referenced token", () => {
  const tokens = resolveTokens(config);
  // Both the original and the alias exist with their own $path.
  expect(tokens["color.red.5"].$path).toBe("color.red.5");
  expect(tokens["color.red.5"].$value).toBe("#ff0000");
  expect(tokens["brand.primary"].$path).toBe("brand.primary");
  expect(tokens["brand.primary"].$value).toBe("#ff0000");
  expect(tokens["brand.primary"].$alias).toBe("color.red.5");
});

test("re-resolving a config after alias lookup is stable", () => {
  // resolveToken used to write metadata back into the shared config object,
  // corrupting subsequent lookups.
  resolveToken("brand.primary", config);
  const red5 = resolveToken("color.red.5", config);
  expect(red5?.$path).toBe("color.red.5");
});

test("serialized output contains each var exactly once", () => {
  const css = serializeTokensToCSS(resolveTokens(config));
  expect(css.match(/--color-red-5:/g)).toHaveLength(1);
  expect(css.match(/--brand-primary:/g)).toHaveLength(1);
  expect(css).toContain("--color-red-5: #ff0000;");
  expect(css).toContain("--brand-primary: #ff0000;");
  expect(css).toContain("--color-red-5-rgb: 255, 0, 0;");
});

test("categorize matches array-form scales for compound properties", () => {
  // width accepts tokens from width/size/space in priority order
  const css = serializeTokensToCSS(
    resolveTokens({
      width: { $type: "dimension", screen: { $value: "100vw" } },
      size: { $type: "dimension", lg: { $value: "2rem" } },
    }),
  );
  expect(css).toContain("--width-screen: 100vw;");
  expect(css).toContain("--size-lg: 2rem;");
});
