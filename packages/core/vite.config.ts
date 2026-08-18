import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: "es2020",
    outDir: "dist",
    lib: {
      entry: {
        index: "src/index.ts",
        css: "src/css.ts",
        categorize: "src/categorize.ts",
        tokens: "src/tokens.ts",
      },
      formats: ["es"],
    },
    rollupOptions: {
      external: ["dlv"],
    },
  },
});
