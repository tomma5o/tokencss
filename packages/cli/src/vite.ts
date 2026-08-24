import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { loadConfig, resolveExtends } from "./config.js";
import { resolveTokens, normalizeTokens } from "./tokens.js";
import { serializeTokensToCSS } from "./css.js";

const VIRTUAL_ID = "virtual:breezecss";
// `.css` suffix so Vite's CSS pipeline (HMR updateStyle) picks the module up
const RESOLVED_ID = "\0" + VIRTUAL_ID + ".css";

export interface BreezecssViteOptions {
  /** Directory containing token.config.json or package.json. Defaults to the Vite project root. */
  cwd?: string;
  /** Config object, skipping file lookup. Its `extends` chain is still resolved. */
  config?: Record<string, any>;
}

/** Collects relative `extends` file paths from an already-merged config chain. */
function collectExtendsFiles(config: Record<string, any>, fromDir: string): string[] {
  const files: string[] = [];
  const list = Array.isArray(config.extends) ? config.extends : [config.extends];
  for (const id of list.filter(Boolean)) {
    if (typeof id === "string" && (id.startsWith("./") || id.startsWith("../"))) {
      files.push(resolve(fromDir, id));
    }
  }
  return files;
}

/**
 * Vite plugin that compiles token.config.json into CSS custom properties.
 *
 * Usage: add `breezecss()` to your vite config plugins, then either
 * `import "virtual:breezecss"` in your app entry or `@import "breezecss"`
 * in your CSS. The tokens regenerate automatically whenever the config
 * changes (token.config.json, package.json#breezecss, or any relative
 * `extends` file).
 */
export default function breezecss(options: BreezecssViteOptions = {}): Plugin {
  let root = process.cwd();
  let css = "";

  async function regenerate(): Promise<string | undefined> {
    const dir = options.cwd ?? root;
    if (options.config) {
      const config = normalizeTokens(await resolveExtends(options.config, dir));
      css = serializeTokensToCSS(resolveTokens(config)) + "\n";
      return undefined;
    }
    const configPath = resolve(dir, "token.config.json");
    const pkgPath = resolve(dir, "package.json");
    const config = await loadConfig(dir);
    css = serializeTokensToCSS(resolveTokens(config)) + "\n";
    // Recompute watched files so relative extends are tracked too
    const files = [configPath, pkgPath];
    if (existsSync(configPath)) {
      const raw = JSON.parse(
        await import("node:fs/promises").then((fs) => fs.readFile(configPath, "utf-8")),
      );
      files.push(...collectExtendsFiles(raw, dir));
    } else if (existsSync(pkgPath)) {
      const raw = JSON.parse(
        await import("node:fs/promises").then((fs) => fs.readFile(pkgPath, "utf-8")),
      );
      if (raw.breezecss) files.push(...collectExtendsFiles(raw.breezecss, dir));
    }
    return files.join("\0");
  }

  return {
    name: "breezecss",
    enforce: "pre",
    transform(code, id) {
      // postcss requires @import to end with `;` — tolerate a missing one so
      // `@import "breezecss"` without semicolon doesn't produce
      // "Child nodes are attached to it" errors.
      if (!/\.(css|pcss|postcss)(\?|$)/.test(id)) return;
      if (!code.includes('@import "breezecss"') && !code.includes("@import 'breezecss'")) return;
      const fixed = code.replace(/@import\s+(["'])breezecss\1(?!\s*;)/g, '@import "breezecss";');
      return fixed === code ? undefined : fixed;
    },
    configResolved(config) {
      root = config.root;
    },
    async buildStart() {
      await regenerate();
    },
    resolveId(id, importer) {
      // bare "breezecss" only when imported from a CSS file (@import "breezecss"),
      // so the runtime JS package name keeps resolving to node_modules
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      if (
        id === "breezecss" &&
        importer &&
        /\.(css|pcss|postcss|scss|sass|less|styl|vue|astro|svelte)(\?|$)/.test(importer)
      ) {
        return RESOLVED_ID;
      }
    },
    load(id) {
      if (id === RESOLVED_ID) return css;
    },
    async configureServer(server) {
      if (options.config) return; // inline config: nothing to watch
      let watched: string[];
      try {
        const list = await regenerate();
        watched = list ? list.split("\0") : [];
      } catch {
        watched = [];
      }
      const dir = options.cwd ?? root;
      const candidates = [resolve(dir, "token.config.json"), resolve(dir, "package.json")];
      watched = [...new Set([...watched, ...candidates])];
      server.watcher.add(watched);

      const reload = async () => {
        try {
          const list = await regenerate();
          if (list) {
            const next = list.split("\0");
            const added = next.filter((f) => !watched.includes(f));
            if (added.length) {
              watched = [...new Set([...watched, ...next])];
              server.watcher.add(added);
            }
          }
        } catch (error) {
          server.config.logger.error(
            `[breezecss] ${error instanceof Error ? error.message : error}`,
          );
          return; // keep serving the last good tokens
        }
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) {
          server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: "full-reload" });
        }
      };

      server.watcher.on("change", (file) => {
        if (watched.includes(file)) reload();
      });
      server.watcher.on("add", (file) => {
        if (candidates.includes(file)) reload();
      });
      server.watcher.on("unlink", (file) => {
        if (candidates.includes(file)) reload();
      });
    },
  };
}

export { VIRTUAL_ID as BREEZECSS_VIRTUAL_ID };
