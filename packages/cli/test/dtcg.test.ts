import { expect, test } from "vitest";
import { normalizeTokens, resolveTokens, resolveTokensByScale } from "../src/tokens";

const legacyConfig = {
  color: {
    type: "color",
    blue: {
      4: { value: "#4dabf7", description: "Primary blue" },
    },
  },
  brand: { value: "{color.blue.4}" },
};

const dtcgConfig = {
  color: {
    $type: "color",
    blue: {
      4: { $value: "#4dabf7", $description: "Primary blue" },
    },
  },
  brand: { $value: "{color.blue.4}" },
};

test("legacy and DTCG configs resolve identically", () => {
  expect(resolveTokens(legacyConfig)).toEqual(resolveTokens(dtcgConfig));
  expect(resolveTokensByScale(legacyConfig)).toEqual(resolveTokensByScale(dtcgConfig));
});

test("DTCG config resolves with group-level $type inheritance and alias resolution", () => {
  const resolved = resolveTokens(dtcgConfig);

  const blue = resolved["color.blue.4"];
  expect(blue.$value).toBe("#4dabf7");
  expect(blue.$type).toBe("color");
  expect(blue.$description).toBe("Primary blue");
  expect(blue.$scale).toBe("color");

  const brand = resolved["brand"];
  expect(brand.$value).toBe("#4dabf7");
  expect(brand.$type).toBe("color");
  expect(brand.$alias).toBe("color.blue.4");
  expect(brand.$path).toBe("brand");
});

test("DTCG key wins when legacy and modern keys are mixed", () => {
  const resolved = resolveTokens({
    color: {
      type: "dimension",
      $type: "color",
      red: { value: "#000", $value: "#F00" },
    },
  });
  const red = resolved["color.red"];
  expect(red.$value).toBe("#F00");
  expect(red.$type).toBe("color");
});

test("normalizeTokens does not descend into composite value payloads", () => {
  const input = {
    shadow: {
      type: "shadow",
      sm: { value: { "offset-x": "0px", color: "#000", opacity: 0.05 } },
    },
  };
  const normalized = normalizeTokens(input);
  expect(normalized.shadow.sm.$value).toEqual({ "offset-x": "0px", color: "#000", opacity: 0.05 });
  // input is not mutated
  expect(input.shadow.sm.value).toEqual({ "offset-x": "0px", color: "#000", opacity: 0.05 });
});
