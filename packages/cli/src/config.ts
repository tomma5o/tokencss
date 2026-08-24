import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeTokens } from "./tokens.js";

// Resolved relative to this module so the preset ships inside the package:
// src/config.ts -> ../preset/... in the workspace, dist/config.js -> ../preset/... when published.
const PRESET_PATH = fileURLToPath(new URL("../preset/token.config.json", import.meta.url));
const SCALES_PATH = fileURLToPath(new URL("../token.config.json", import.meta.url));
const PRESET_IDS = new Set(["breezecss/preset"]);
const SCALE_IDS = new Set(["breezecss/scales", "breezecss"]);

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
  let text: string;
  try {
    text = await readFile(path, "utf-8");
  } catch {
    throw new Error(`Config file not found: ${path}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}: ${error instanceof Error ? error.message : error}`);
  }
}

export async function resolveExtends(
  config: Record<string, any>,
  fromDir: string,
  resolving: string[] = [],
): Promise<Record<string, any>> {
  const { extends: extendList, ...rest } = config;
  let merged: Record<string, any> = {};
  const list = Array.isArray(extendList) ? extendList : [extendList];
  for (const id of list.filter(Boolean)) {
    let base: Record<string, any>;
    if (PRESET_IDS.has(id)) {
      base = await loadJson(PRESET_PATH);
    } else if (SCALE_IDS.has(id)) {
      base = await loadJson(SCALES_PATH);
    } else {
      const path = resolve(fromDir, id);
      if (resolving.includes(path)) {
        throw new Error(`Circular extends detected: ${[...resolving, path].join(" -> ")}`);
      }
      base = await resolveExtends(await loadJson(path), dirname(path), [...resolving, path]);
    }
    merged = deepMerge(merged, base);
  }
  return deepMerge(merged, rest);
}

/**
 * Loads the breezecss config from `cwd`: `token.config.json` if present,
 * otherwise the `"breezecss"` key in `package.json`. When neither exists the
 * default preset is used — config files are entirely optional.
 * Resolves the `extends` chain and returns the merged config normalized to
 * the DTCG format.
 */
export async function loadConfig(cwd: string = process.cwd()): Promise<Record<string, any>> {
  const configPath = resolve(cwd, "token.config.json");
  if (existsSync(configPath)) {
    const raw = await loadJson(configPath);
    return normalizeTokens(await resolveExtends(raw, cwd));
  }
  const pkgPath = resolve(cwd, "package.json");
  if (existsSync(pkgPath)) {
    const pkg = await loadJson(pkgPath);
    if (pkg.breezecss && typeof pkg.breezecss === "object") {
      return normalizeTokens(await resolveExtends(pkg.breezecss, cwd));
    }
  }
  return normalizeTokens(await resolveExtends({ extends: ["breezecss/preset"] }, cwd));
}
