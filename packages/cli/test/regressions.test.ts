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

test("re-resolving a config with custom typedefs is stable (no double-wrap)", () => {
  const cfg = {
    $types: {
      $type: "typedef",
      shadow: {
        $value: {
          x: { $type: "dimension", required: true },
          y: { $type: "dimension", required: true },
          color: { $type: "color", required: true },
        },
      },
    },
    shadow: {
      $type: "{$types.shadow}",
      sm: { $value: { x: "0px", y: "1px", color: "#000" } },
    },
  };
  const first = resolveTokens(cfg);
  const second = resolveTokens(cfg);
  // resolution is idempotent: the shared config is not mutated, so a second
  // pass produces identical output instead of double-wrapped {$value:{$value}}
  expect(JSON.stringify(second["shadow.sm"].$value)).toBe(
    JSON.stringify(first["shadow.sm"].$value),
  );
  expect(JSON.stringify(second["shadow.sm"].$value)).not.toContain('"$value":{"$value"');
  // and the source config is untouched
  expect(cfg.shadow.sm.$value).toEqual({ x: "0px", y: "1px", color: "#000" });
});

test("circular aliases throw a named error instead of stack overflow", () => {
  const cfg = {
    a: { $type: "color", $value: "{b}" },
    b: { $type: "color", $value: "{a}" },
  };
  expect(() => resolveToken("a", cfg)).toThrow(/Circular alias.*a.*b/i);
});

test("unknown alias target throws a named error", () => {
  const cfg = { brand: { $type: "color", $value: "{color.missing}" } };
  expect(() => resolveToken("brand", cfg)).toThrow(/brand.*color\.missing/i);
});

test("unknown custom typedef throws a named error", () => {
  const cfg = { shadow: { $type: "{$types.nope}", sm: { $value: {} } } };
  expect(() => resolveTokens(cfg)).toThrow(/typedef/i);
});

test("shadow without spread does not emit undefined", () => {
  const css = serializeTokensToCSS(
    resolveTokens({
      shadow: {
        $type: "shadow",
        sm: { $value: { "offset-x": "0px", "offset-y": "1px", blur: "2px", color: "#000" } },
      },
    }),
  );
  expect(css).not.toContain("undefined");
  expect(css).toContain("--shadow-sm: 0px 1px 2px rgba(0, 0, 0, 1);");
});

test("non-hex colors get no -rgb companion", () => {
  const css = serializeTokensToCSS(
    resolveTokens({
      color: {
        $type: "color",
        modern: { $value: "oklch(0.7 0.1 250)" },
        named: { $value: "rebeccapurple" },
        hex: { $value: "#663399" },
      },
    }),
  );
  expect(css).toContain("--color-modern: oklch(0.7 0.1 250);");
  expect(css).not.toContain("--color-modern-rgb");
  expect(css).not.toContain("--color-named-rgb");
  expect(css).toContain("--color-hex-rgb: 102, 51, 153;");
  expect(css).not.toContain("0, 0, 0");
});
