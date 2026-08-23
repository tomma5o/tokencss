import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  loadConfig,
  normalizeTokens,
  resolveExtends,
  resolveTokens,
  serializeTokensToCSS,
} from "@breezecss/core";

export { deepMerge, loadConfig } from "@breezecss/core";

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
