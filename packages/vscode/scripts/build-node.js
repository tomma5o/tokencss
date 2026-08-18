const isDev = process.argv.includes("--watch");

const options = {
  entryPoints: {
    extension: "./src/extension.ts",
  },
  bundle: true,
  sourcemap: isDev ? true : false,
  outdir: "./dist",
  external: ["vscode"],
  format: "cjs",
  target: "node14",
  platform: "node",
  tsconfig: "./tsconfig.json",
  minify: isDev ? false : true,
  inject: ["./import-meta.js"],
  define: {
    "import.meta": `import_meta`,
  },
  plugins: [
    {
      name: "umd2esm",
      setup(build) {
        build.onResolve({ filter: /^(vscode-.*|estree-walker|jsonc-parse)/ }, (args) => {
          const pathUmd = require.resolve(args.path, {
            paths: [args.resolveDir],
          });
          const pathEsm = pathUmd.replace("/umd/", "/esm/");
          return { path: pathEsm };
        });
      },
    },
  ],
};

async function main() {
  const esbuild = require("esbuild");
  if (isDev) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
  } else {
    await esbuild.build(options);
  }
}

main().catch(() => process.exit(1));
