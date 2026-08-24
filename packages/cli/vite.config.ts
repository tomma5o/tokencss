import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [dts({ include: ["src"] })],
  ssr: {
    // bundle runtime deps so the CLI ships fully self-contained
    noExternal: ["dlv"],
  },
  build: {
    target: "es2022",
    outDir: "dist",
    ssr: true,
    lib: {
      entry: {
        index: "src/index.ts",
        cli: "src/cli.ts",
        vite: "src/vite.ts",
      },
      formats: ["es"],
    },
    rollupOptions: {
      external: [/^node:/, "vite"],
      output: {
        banner: (chunk) => (chunk.name === "cli" ? "#!/usr/bin/env node" : ""),
      },
    },
  },
});
