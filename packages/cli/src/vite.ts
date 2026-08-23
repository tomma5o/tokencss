import { resolve } from "node:path";
import type { Plugin } from "vite";
import { loadConfig, resolveExtends } from "./config.js";
import { resolveTokens, normalizeTokens } from "./tokens.js";
import { serializeTokensToCSS } from "./css.js";

const VIRTUAL_ID = "virtual:breezecss";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

export interface BreezecssViteOptions {
  /** Directory containing token.config.json or package.json. Defaults to the Vite project root. */
  cwd?: string;
  /** Config object, skipping file lookup. Its `extends` chain is still resolved. */
  config?: Record<string, any>;
}

/**
 * Vite plugin that compiles token.config.json into CSS custom properties.
 *
 * Usage: add `breezecss()` to your vite config plugins, then either
 * `import "virtual:breezecss"` in your app entry or `@import "breezecss"`
 * in your CSS. The tokens regenerate automatically whenever the config
 * changes (token.config.json or package.json#breezecss).
 */
export default function breezecss(options: BreezecssViteOptions = {}): Plugin {
  let root = process.cwd();
  let css = "";

  async function regenerate() {
    const config = options.config
      ? normalizeTokens(await resolveExtends(options.config, options.cwd ?? root))
      : await loadConfig(options.cwd ?? root);
    css = serializeTokensToCSS(resolveTokens(config)) + "\n";
  }

  return {
    name: "breezecss",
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
    configureServer(server) {
      if (options.config) return; // inline config: nothing to watch
      const dir = options.cwd ?? root;
      const watched = [resolve(dir, "token.config.json"), resolve(dir, "package.json")];
      server.watcher.add(watched);
      server.watcher.on("change", async (file) => {
        if (!watched.includes(file)) return;
        await regenerate();
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) {
          server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: "full-reload" });
        }
      });
    },
  };
}

export { VIRTUAL_ID as BREEZECSS_VIRTUAL_ID };
