import { resolve } from "node:path";
import { build } from "./index.js";

const args = process.argv.slice(2);
const command = args[0];

function flag(name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? undefined : args[index + 1];
}

async function main() {
  switch (command) {
    case "build": {
      const cwd = resolve(flag("cwd") ?? process.cwd());
      const out = flag("out") ?? "tokens.css";
      const outPath = await build({ cwd, out });
      console.log(`✓ tokens built → ${outPath}`);
      break;
    }
    case undefined:
    case "help":
    case "--help":
    case "-h": {
      console.log(`breezecss — design tokens to CSS custom properties

Usage:
  breezecss build [--cwd <dir>] [--out <file>]

Options:
  --cwd   Directory containing token.config.json (default: current directory)
  --out   Output CSS file (default: tokens.css)
`);
      break;
    }
    default: {
      console.error(`Unknown command: ${command}\nRun "breezecss --help" for usage.`);
      process.exit(1);
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
