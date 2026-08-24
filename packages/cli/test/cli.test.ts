import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { build, deepMerge, loadConfig } from "../src/index.js";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "breezecss-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

test("deepMerge recursively merges objects, replaces arrays/primitives", () => {
  expect(
    deepMerge({ a: { b: 1, c: 2 }, d: [1, 2], e: "x" }, { a: { b: 9 }, d: [3], f: true }),
  ).toEqual({ a: { b: 9, c: 2 }, d: [3], e: "x", f: true });
});

test("build emits tokens.css from preset via extends", async () => {
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({ extends: ["breezecss/preset"] }),
  );
  const outPath = await build({ cwd: dir });
  expect(outPath).toBe(join(dir, "tokens.css"));
  const css = await readFile(outPath, "utf-8");
  expect(css).toContain(":root {");
  expect(css).toContain("--color-red-5: #ff6b6b;");
  expect(css).toContain("--color-red-5-rgb: 255, 107, 107;");
  expect(css).toContain("--space-md: 1.25rem;");
  expect(css).toContain("--radius-md: 0.375rem;");
  expect(css).toContain("--media-sm: (min-width: 640px);");
  expect(css).toContain("--breezecss: 1;");
});

test("user config overrides preset tokens", async () => {
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({
      extends: ["breezecss/preset"],
      color: { red: { 5: { $value: "#ff0000" } } },
      brand: { $type: "color", primary: { $value: "{color.red.5}" } },
    }),
  );
  await build({ cwd: dir });
  const css = await readFile(join(dir, "tokens.css"), "utf-8");
  // overridden value wins
  expect(css).toContain("--color-red-5: #ff0000;");
  // untouched preset tokens survive the merge
  expect(css).toContain("--color-red-6: #fa5252;");
  // alias to the overridden token resolves to the new value
  expect(css).toContain("--brand-primary: #ff0000;");
});

test("legacy value/type keys in user config still work", async () => {
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({
      color: { $type: "color", brand: { value: "#123456", type: "color" } },
    }),
  );
  await build({ cwd: dir });
  const css = await readFile(join(dir, "tokens.css"), "utf-8");
  expect(css).toContain("--color-brand: #123456;");
});

test("out key in config sets the output path", async () => {
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({
      out: "dist/vars.css",
      color: { $type: "color", a: { $value: "#000" } },
    }),
  );
  const outPath = await build({ cwd: dir });
  expect(outPath).toBe(join(dir, "dist/vars.css"));
});

test("--out option overrides the config out key", async () => {
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({
      out: "dist/from-config.css",
      color: { $type: "color", a: { $value: "#000" } },
    }),
  );
  const outPath = await build({ cwd: dir, out: "from-flag.css" });
  expect(outPath).toBe(join(dir, "from-flag.css"));
});

test("respects --out option", async () => {
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({ color: { $type: "color", a: { $value: "#000" } } }),
  );
  const outPath = await build({ cwd: dir, out: "dist/vars.css" });
  expect(outPath).toBe(join(dir, "dist/vars.css"));
});

test("loadConfig falls back to the preset when no config exists", async () => {
  const config = await loadConfig(dir);
  expect(config.color.red["5"].$value).toBe("#ff6b6b");
});

test("build works with zero config files", async () => {
  const outPath = await build({ cwd: dir });
  const css = await readFile(outPath, "utf-8");
  expect(css).toContain("--color-red-5: #ff6b6b;");
  expect(css).toContain("--space-md: 1.25rem;");
});

test("loadConfig falls back to package.json#breezecss", async () => {
  await writeFile(
    join(dir, "package.json"),
    JSON.stringify({
      name: "fixture",
      breezecss: {
        extends: ["breezecss/preset"],
        color: { brand: { $value: "#5f3dc4" } },
      },
    }),
  );
  const config = await loadConfig(dir);
  expect(config.color.brand.$value).toBe("#5f3dc4");
  // preset merged underneath
  expect(config.color.red["5"].$value).toBe("#ff6b6b");
});

test("circular extends throws a named error", async () => {
  await writeFile(join(dir, "a.json"), JSON.stringify({ extends: ["./b.json"] }));
  await writeFile(join(dir, "b.json"), JSON.stringify({ extends: ["./a.json"] }));
  await writeFile(join(dir, "token.config.json"), JSON.stringify({ extends: ["./a.json"] }));
  await expect(build({ cwd: dir })).rejects.toThrow(/Circular extends/);
});

test("missing extends file throws with the file path", async () => {
  await writeFile(join(dir, "token.config.json"), JSON.stringify({ extends: ["./nope.json"] }));
  await expect(build({ cwd: dir })).rejects.toThrow(/nope\.json/);
});

test("invalid JSON extends throws with the file path", async () => {
  await writeFile(join(dir, "bad.json"), "{ not json");
  await writeFile(join(dir, "token.config.json"), JSON.stringify({ extends: ["./bad.json"] }));
  await expect(build({ cwd: dir })).rejects.toThrow(/bad\.json/);
});

test("token.config.json wins over package.json#breezecss", async () => {
  await writeFile(
    join(dir, "package.json"),
    JSON.stringify({ name: "fixture", breezecss: { color: { from: { $value: "pkg" } } } }),
  );
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({ color: { from: { $value: "file" } } }),
  );
  const config = await loadConfig(dir);
  expect(config.color.from.$value).toBe("file");
});

test("extends a local relative config file", async () => {
  await writeFile(
    join(dir, "base.json"),
    JSON.stringify({ color: { $type: "color", base: { $value: "#111" } } }),
  );
  await writeFile(
    join(dir, "token.config.json"),
    JSON.stringify({
      extends: ["./base.json"],
      color: { $type: "color", override: { $value: "#222" } },
    }),
  );
  await build({ cwd: dir });
  const css = await readFile(join(dir, "tokens.css"), "utf-8");
  expect(css).toContain("--color-base: #111;");
  expect(css).toContain("--color-override: #222;");
});
