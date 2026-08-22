import { expect, test } from "vitest";
import Ajv from "ajv";
import schema from "../schema.json";
import preset from "../preset/token.config.json";
import coreConfig from "../token.config.json";
import scalesFixture from "./fixtures/scales/token.config.json";
import basicFixture from "./fixtures/basic/token.config.json";

const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);

function expectValid(name: string, config: unknown) {
  const valid = validate(config);
  if (!valid) {
    console.error(name, validate.errors?.slice(0, 5));
  }
  expect(valid, `${name} should validate against schema.json`).toBe(true);
}

test("preset validates against the schema", () => {
  expectValid("preset", preset);
});

test("core scale-types config validates", () => {
  expectValid("core token.config.json", coreConfig);
});

test("test fixtures validate", () => {
  expectValid("scales fixture", scalesFixture);
  expectValid("basic fixture", basicFixture);
});

test("a typical user config validates", () => {
  expectValid("user config", {
    $schema: "https://unpkg.com/@tokencss/core/schema.json",
    extends: ["@tokencss/core/preset"],
    color: {
      $type: "color",
      brand: { $value: "#5f3dc4", $description: "Brand color" },
      accent: { $value: "{color.brand}" },
    },
  });
});

test("rejects tokens with unknown properties", () => {
  expect(validate({ color: { $type: "color", bad: { $value: "#fff", bogus: true } } })).toBe(false);
});

test("rejects non-token leaf values", () => {
  expect(validate({ color: { $type: "color", bad: "not-a-token" } })).toBe(false);
});
