import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { loadConfig, resolveExtends } from "./config.js";
import { serializeTokensToCSS } from "./css.js";
import { normalizeTokens, resolveTokens } from "./tokens.js";

// Curated public API — internals stay internal.
export { categorize, getTokensForProperty } from "./categorize.js";
export { deepMerge, loadConfig, resolveExtends } from "./config.js";
export { pathToVarName, serializeToken, serializeTokensToCSS } from "./css.js";
export { normalizeTokens, resolveToken, resolveTokens, resolveTokensByScale } from "./tokens.js";
export type { Scale, Token } from "./types.js";

export interface BuildOptions {
  /** Directory to resolve the config from. Defaults to process.cwd(). */
  cwd?: string;
  /** Output file path (relative to cwd unless absolute). Overrides the config's `out` key. Defaults to "tokens.css". */
  out?: string;
  /** Config object, skipping file lookup. */
  config?: Record<string, any>;
}

export async function build({
  cwd = process.cwd(),
  out,
  config,
}: BuildOptions = {}): Promise<string> {
  const resolved = config
    ? normalizeTokens(await resolveExtends(config, cwd))
    : await loadConfig(cwd);
  // `out` is a build hint, not a token group — strip before resolving
  const { out: configOut, ...tokenConfig } = resolved;
  const css = serializeTokensToCSS(resolveTokens(tokenConfig)) + "\n";
  const outPath = resolve(cwd, out ?? configOut ?? "tokens.css");
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, css, "utf-8");
  return outPath;
}
