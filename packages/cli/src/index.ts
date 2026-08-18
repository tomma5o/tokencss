import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { normalizeTokens, resolveTokens, serializeTokensToCSS } from "@tokencss/core";

export interface BuildOptions {
  /** Directory to resolve token.config.json from. Defaults to process.cwd(). */
  cwd?: string;
  /** Output file path (relative to cwd unless absolute). Defaults to "tokens.css". */
  out?: string;
  /** Config object, skipping file lookup. */
  config?: Record<string, any>;
}

const require = createRequire(import.meta.url);
const PRESET_ID = "@tokencss/core/preset";
const CORE_ID = "@tokencss/core";

function isPlainObject(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deep-merge `override` onto `base`. Objects merge recursively; arrays and
 * primitives are replaced. Neither input is mutated.
 */
export function deepMerge<T>(base: T, override: any): T {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override === undefined ? base : override;
  }
  const result: Record<string, any> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    result[key] = key in result ? deepMerge(result[key], value) : value;
  }
  return result as T;
}

async function loadJson(path: string): Promise<Record<string, any>> {
  return JSON.parse(await readFile(path, "utf-8"));
}

async function resolveExtends(
  config: Record<string, any>,
  fromDir: string,
): Promise<Record<string, any>> {
  const { extends: extendList, ...rest } = config;
  let merged: Record<string, any> = {};
  const list = Array.isArray(extendList) ? extendList : [extendList];
  for (const id of list.filter(Boolean)) {
    let base: Record<string, any>;
    if (id === PRESET_ID || id === "tokencss/preset") {
      base = await loadJson(require.resolve(PRESET_ID));
    } else if (id === CORE_ID || id === "tokencss") {
      base = await loadJson(require.resolve("@tokencss/core/token.config.json"));
    } else {
      const path = resolve(fromDir, id);
      base = await resolveExtends(await loadJson(path), dirname(path));
    }
    merged = deepMerge(merged, base);
  }
  return deepMerge(merged, rest);
}

export async function loadConfig(cwd: string = process.cwd()): Promise<Record<string, any>> {
  const path = resolve(cwd, "token.config.json");
  if (!existsSync(path)) {
    throw new Error(`No token.config.json found in ${cwd}`);
  }
  const raw = await loadJson(path);
  return normalizeTokens(await resolveExtends(raw, cwd));
}

export async function build({
  cwd = process.cwd(),
  out = "tokens.css",
  config,
}: BuildOptions = {}): Promise<string> {
  const resolved = config
    ? normalizeTokens(await resolveExtends(config, cwd))
    : await loadConfig(cwd);
  const css = serializeTokensToCSS(resolveTokens(resolved)) + "\n";
  const outPath = resolve(cwd, out);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, css, "utf-8");
  return outPath;
}
