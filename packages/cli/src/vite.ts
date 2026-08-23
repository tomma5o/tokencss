import { resolve } from "node:path";
import type { Plugin } from "vite";
import { loadConfig } from "./config.js";
import { resolveTokens } from "./tokens.js";
import { serializeTokensToCSS } from "./css.js";

const VIRTUAL_ID = "virtual:breezecss";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

export interface BreezecssViteOptions {
  /** Directory containing token.config.json. Defaults to the Vite project root. */
  cwd?: string;
}

/**
 * Vite plugin that compiles token.config.json into CSS custom properties.
 *
 * Usage: add `breezecss()` to your vite config plugins, then
 * `import "virtual:breezecss"` once in your app entry. The virtual module
 * regenerates automatically whenever token.config.json changes.
 */
export default function breezecss(options: BreezecssViteOptions = {}): Plugin {
  let root = process.cwd();
  let css = "";

  async function regenerate() {
    const config = await loadConfig(options.cwd ?? root);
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
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id === RESOLVED_ID) return css;
    },
    configureServer(server) {
      const configPath = resolve(options.cwd ?? root, "token.config.json");
      server.watcher.add(configPath);
      server.watcher.on("change", async (file) => {
        if (file !== configPath) return;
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
