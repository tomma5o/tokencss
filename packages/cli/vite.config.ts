import { defineConfig } from "vite";

export default defineConfig({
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
      },
      formats: ["es"],
    },
    rollupOptions: {
      external: [/^node:/],
      output: {
        banner: (chunk) => (chunk.name === "cli" ? "#!/usr/bin/env node" : ""),
      },
    },
  },
});
