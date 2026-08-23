import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { categorize } from "./categorize.js";
import { loadConfig, resolveExtends } from "./config.js";
import { pathToVarName, serializeTokensToCSS } from "./css.js";
import { normalizeTokens, resolveTokens } from "./tokens.js";

export * from "./categorize.js";
export * from "./config.js";
export * from "./tokens.js";
export * from "./css.js";

/** Maps an object of `{ property: tokenName }` to `var(--scale-name)` references. */
export const tokens = (obj: Record<string, any>) => {
  const result = Object.assign({}, obj);
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === "string") {
      const scale = categorize(key, value, { scales: {} });
      if (scale) {
        result[key] = `var(${pathToVarName([scale, value].join("-"))})`;
      }
    }
  }
  return result;
};

export interface BuildOptions {
  /** Directory to resolve token.config.json from. Defaults to process.cwd(). */
  cwd?: string;
  /** Output file path (relative to cwd unless absolute). Defaults to "tokens.css". */
  out?: string;
  /** Config object, skipping file lookup. */
  config?: Record<string, any>;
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
