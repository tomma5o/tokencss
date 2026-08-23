# Breeze CSS

Breeze CSS is an opinionated design token theme and compiler. It turns a `token.config.json` file — following the W3C [Design Tokens (DTCG) format](https://tr.designtokens.org/format/) — into a single `tokens.css` file of CSS custom properties you can use anywhere.

**No bundler plugins required. One config in, one CSS file out.**

Conceptually, it sits between [Open Props](https://open-props.style) (an opinionated theme, but hand-written CSS) and [Style Dictionary](https://styledictionary.com)/[Terrazzo](https://terrazzo.app) (token compilers with no theme of their own): Breeze CSS ships both — a complete, curated preset theme _and_ the CLI that compiles it.

## Installation

```shell
npm install breezecss
```

## Usage

The simplest setup needs no config at all — just build the default preset:

```shell
npx breezecss build
```

To customize the theme, create a `token.config.json` in the root of your project (see [Where the config lives](#where-the-config-lives) for alternatives):

```json
{
  "extends": ["breezecss/preset"],
  "color": {
    "brand": { "$value": "#5f3dc4" }
  }
}
```

Then rebuild your variables:

```shell
npx breezecss build
```

This writes `tokens.css` — a `:root` block with every token as a custom property:

```css
:root {
  --color-red-5: #ff6b6b;
  --color-red-5-rgb: 255, 107, 107;
  --space-md: 1.25rem;
  --radius-md: 0.375rem;
  /* ...hundreds more */
}
```

Import it once in your stylesheet and use the variables directly:

```css
@import "./tokens.css";

.box {
  background: var(--color-red-5);
  border-radius: var(--radius-md);
  padding: var(--space-md);
}
```

CLI options:

```shell
npx breezecss build --cwd ./my-project --out dist/vars.css
```

## Vite plugin

Using Vite (or any Vite-based framework)? Skip the manual build step — the same package ships a plugin that serves the tokens as a virtual module and regenerates them when the config changes:

```js
// vite.config.js
import breezecss from "breezecss/vite";

export default {
  plugins: [breezecss()],
};
```

Then pull the tokens in from CSS (customized by your config):

```css
/* src/style.css */
@import "breezecss";
```

or from JS if you prefer: `import "virtual:breezecss";` in your app entry. Either way, tokens hot-reload on config changes and no `tokens.css` file lands in your repo.

## Zero-config preset

Just want the default theme? The package ships a prebuilt `preset.css` — no build step, no plugin, no config file:

```css
@import "breezecss/preset.css";
```

(Works with any bundler that resolves `@import` from node_modules, or via a plain `<link>` if your setup copies static assets.)

## Where the config lives

Config is **optional** — with no config at all, the default preset is used. When you do customize, three options in priority order:

**1. Inline in the plugin** (Vite only):

```js
breezecss({
  config: {
    extends: ["breezecss/preset"],
    color: { brand: { $value: "#5f3dc4" } },
  },
});
```

**2. `token.config.json`** in the project root (works with both CLI and plugin).

**3. A `"breezecss"` key in `package.json`** — same content as `token.config.json`:

```json
{
  "breezecss": {
    "extends": ["breezecss/preset"],
    "color": { "brand": { "$value": "#5f3dc4" } }
  }
}
```

If both file and key exist, `token.config.json` wins.

## Output path

The CLI writes `tokens.css` by default. Set a different path with the `out` key in your config:

```json
{
  "extends": ["breezecss/preset"],
  "out": "public/tokens.css"
}
```

The `--out` CLI flag (and the `out` option of `build()`) takes precedence over the config key.

## Configuration

Your `token.config.json` follows the DTCG format: tokens carry `$value`, `$type`, and optional `$description`/`$extensions`. Group-level `$type` is inherited by nested tokens.

> **Editor validation**: this repo associates `token.config.json` with a self-contained DTCG schema via `.vscode/settings.json` (`json.schemas`). The officially hosted DTCG schema is not used because its sub-schema references currently return 404.

> **Note**: Legacy configs using the old draft keys (`value`, `type`, `description`, `extensions`) are still accepted and normalized automatically — but prefer the `$`-prefixed keys.

You may either extend our built-in [Preset](packages/core/preset/token.config.json)...

```json
{
  "extends": ["breezecss/preset"]
}
```

Or create your own file from scratch — no `extends` needed, just declare groups and tokens:

```json
{
  "color": {
    "$type": "color",
    "brand": { "$value": "#5f3dc4" },
    "accent": { "$value": "{color.brand}" }
  },
  "space": {
    "$type": "dimension",
    "sm": { "$value": "1rem" },
    "md": { "$value": "1.25rem" }
  }
}
```

For the full list of preset scales and values, see the [preset source](packages/core/preset/token.config.json).

## Overriding and extending

Anything in your config is deep-merged over the preset — override a single token, add your own groups, or alias existing tokens with `{path.to.token}` references:

```json
{
  "extends": ["breezecss/preset"],
  "color": {
    "red": { "5": { "$value": "#ff0000" } },
    "brand": {
      "$type": "color",
      "primary": { "$value": "{color.red.5}" }
    }
  }
}
```

This yields `--color-red-5: #ff0000`, every other preset token untouched, and `--color-brand-primary: #ff0000` (aliases resolve at build time).

You can also extend a local file: `"extends": ["./base.tokens.json"]`.

## The preset

The preset is the heart of Breeze CSS: a curated scale system covering colors (11 hues × 10 steps), space and size (`2xs`–`10xl` t-shirt sizing), radius, shadows, fonts, font sizes/weights, line heights, letter spacing, easing curves, and breakpoints. Every token compiles to a predictably named variable: `--{scale}-{name}`, e.g. `--color-blue-6`, `--font-size-2xl`, `--easing-cubic-in-out`.

Color tokens also emit a `-rgb` companion (`--color-blue-6-rgb: 34, 139, 230`) for use inside `rgb()`/`rgba()` with alpha:

```css
.overlay {
  background: rgb(var(--color-blue-6-rgb) / 0.5);
}
```

Breakpoint tokens are emitted as `--media-{name}` variables plus a combined `--breezecss-media` list, ready for use with `@media` via custom tooling or a PostCSS custom-media step.

## Programmatic API

The CLI is also a library — handy for wiring into your own build scripts:

```js
import { build, loadConfig } from "breezecss";

// build from token.config.json on disk
await build({ cwd: process.cwd(), out: "public/tokens.css" });

// or from an in-memory config
await build({ out: "tokens.css", config: { extends: ["breezecss/preset"] } });

// just load and merge the config (extends resolved, DTCG-normalized)
const config = await loadConfig(process.cwd());
```

## Migrating from the 0.x plugins

Earlier versions of Breeze CSS rewrote shorthand tokens (`background: red.5`) at build time via PostCSS, Vite, and Astro plugins. Those packages have been **removed**: the shorthand is gone in favor of standard `var()` references, and `@inject "breezecss:base"` is replaced by the generated `tokens.css` file. Published 0.x plugin versions remain on npm for existing projects.

## Editor integration

Be sure to install our [Visual Studio Code](https://marketplace.visualstudio.com/items?itemName=breezecss.breezecss-vscode) extension for the best experience.
