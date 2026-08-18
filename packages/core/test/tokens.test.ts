import tokens from "./fixtures/scales/token.config.json";
import { resolveTokens } from "../src/tokens";

import { expect, test } from "vitest";

test("tokens", () => {
  const shadow = resolveTokens(tokens)["shadow.xl"].$value;
  expect(typeof shadow).toBe("object");
  expect(JSON.stringify(shadow)).toBe(
    JSON.stringify([
      {
        x: { $value: "0px", $type: "dimension", required: true },
        y: { $value: "20px", $type: "dimension", required: true },
        blur: { $value: "25px", $type: "dimension", required: true },
        spread: { $value: "-5px", $type: "dimension", required: false },
        color: {
          $value: "#4dabf7",
          $type: "color",
          required: true,
          $path: "color.blue.4",
          $scale: "color",
        },
        opacity: { $value: 0.1, $type: "number", required: false },
      },
      {
        x: { $value: "0px", $type: "dimension", required: true },
        y: { $value: "8px", $type: "dimension", required: true },
        blur: { $value: "10px", $type: "dimension", required: true },
        spread: { $value: "-6px", $type: "dimension", required: false },
        color: { $value: "#000", $type: "color", required: true },
        opacity: { $value: 0.1, $type: "number", required: false },
      },
    ]),
  );
});
