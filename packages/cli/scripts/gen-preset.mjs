// Generates preset.css: the default theme as plain CSS custom properties,
// so consumers can `@import "breezecss/preset.css"` with no build step.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolveTokens, serializeTokensToCSS } from "../dist/index.js";

const presetPath = fileURLToPath(new URL("../preset/token.config.json", import.meta.url));
const preset = JSON.parse(await readFile(presetPath, "utf-8"));
const css = serializeTokensToCSS(resolveTokens(preset)) + "\n";
await writeFile(fileURLToPath(new URL("../preset.css", import.meta.url)), css);
console.log(`✓ preset.css (${css.length} bytes)`);
