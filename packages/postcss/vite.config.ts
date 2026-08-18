import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: "es2020",
    outDir: "dist",
    lib: {
      entry: {
        index: "src/index.ts",
        config: "src/config.ts",
      },
      formats: ["es"],
    },
    rollupOptions: {
      external: [
        "postcss",
        "postcss-value-parser",
        "magic-string",
        "@tokencss/core",
        /^@proload\//,
        /^node:/,
      ],
    },
  },
});
