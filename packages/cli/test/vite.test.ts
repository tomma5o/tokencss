import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import breezecss, { BREEZECSS_VIRTUAL_ID } from "../src/vite.js";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "breezecss-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function runPlugin(config: Record<string, any>) {
  await writeFile(join(dir, "token.config.json"), JSON.stringify(config));
  const plugin = breezecss({ cwd: dir });
  (plugin as any).configResolved?.({ root: dir });
  await (plugin as any).buildStart?.();
  const resolved = (plugin as any).resolveId(BREEZECSS_VIRTUAL_ID);
  return (plugin as any).load(resolved) as string;
}

test("virtual module emits token CSS", async () => {
  const css = await runPlugin({
    extends: ["breezecss/preset"],
    color: { brand: { $value: "#5f3dc4" } },
  });
  expect(css).toContain("--color-red-5: #ff6b6b;");
  expect(css).toContain("--color-brand: #5f3dc4;");
});

test("virtual module id resolves", () => {
  const plugin = breezecss({ cwd: dir });
  expect((plugin as any).resolveId(BREEZECSS_VIRTUAL_ID)).toBe(
    "\0" + BREEZECSS_VIRTUAL_ID + ".css",
  );
  expect((plugin as any).resolveId("other")).toBeUndefined();
});

test('bare "breezecss" resolves from CSS importers only', () => {
  const plugin = breezecss({ cwd: dir });
  const resolve = (id: string, importer?: string) => (plugin as any).resolveId(id, importer);
  expect(resolve("breezecss", "/app/src/style.css")).toBe("\0" + BREEZECSS_VIRTUAL_ID + ".css");
  expect(resolve("breezecss", "/app/src/App.vue")).toBe("\0" + BREEZECSS_VIRTUAL_ID + ".css");
  expect(resolve("breezecss", "/app/src/main.js")).toBeUndefined();
  expect(resolve("breezecss")).toBeUndefined();
});

test('@import "breezecss" without semicolon is fixed in transform', () => {
  const plugin = breezecss({ cwd: dir });
  const transform = (code: string, id: string) => (plugin as any).transform(code, id);
  expect(transform('@import "breezecss"\n\n.box {}', "/app/src/style.css")).toBe(
    '@import "breezecss";\n\n.box {}',
  );
  expect(transform("@import 'breezecss'\n.box {}", "/app/src/style.css")).toBe(
    '@import "breezecss";\n.box {}',
  );
  // already-terminated imports are untouched
  expect(transform('@import "breezecss";\n.box {}', "/app/src/style.css")).toBeUndefined();
  // non-CSS files are untouched
  expect(transform('@import "breezecss"', "/app/src/main.js")).toBeUndefined();
});

test("inline config option skips file lookup", async () => {
  const plugin = breezecss({
    cwd: dir, // no token.config.json here on purpose
    config: {
      extends: ["breezecss/preset"],
      color: { brand: { $value: "#5f3dc4" } },
    },
  });
  (plugin as any).configResolved?.({ root: dir });
  await (plugin as any).buildStart?.();
  const css = (plugin as any).load((plugin as any).resolveId(BREEZECSS_VIRTUAL_ID)) as string;
  expect(css).toContain("--color-brand: #5f3dc4;");
  expect(css).toContain("--color-red-5: #ff6b6b;");
});
