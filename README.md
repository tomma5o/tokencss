# Token CSS

Token CSS is an opinionated design token theme and compiler. It turns a `token.config.json` file — following the W3C [Design Tokens (DTCG) format](https://tr.designtokens.org/format/) — into a single `tokens.css` file of CSS custom properties you can use anywhere.

**No bundler plugins required. One config in, one CSS file out.**

Conceptually, it sits between [Open Props](https://open-props.style) (an opinionated theme, but hand-written CSS) and [Style Dictionary](https://styledictionary.com)/[Terrazzo](https://terrazzo.app) (token compilers with no theme of their own): Token CSS ships both — a complete, curated preset theme _and_ the CLI that compiles it.

## Installation

```shell
npm install tokencss
```

## Usage

Create a `token.config.json` in the root of your project, extending the built-in preset:

```json
{
  "$schema": "https://tokencss.com/schema@0.0.1",
  "extends": ["@tokencss/core/preset"]
}
```

Then build your variables:

```shell
npx tokencss build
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
npx tokencss build --cwd ./my-project --out dist/vars.css
```

## Configuration

Your `token.config.json` follows the DTCG format: tokens carry `$value`, `$type`, and optional `$description`/`$extensions`. Group-level `$type` is inherited by nested tokens.

> **Note**: Legacy configs using the old draft keys (`value`, `type`, `description`, `extensions`) are still accepted and normalized automatically — but prefer the `$`-prefixed keys.

You may either extend our built-in [Preset](https://github.com/tokencss/tokencss/blob/main/packages/core/preset/token.config.json)...

```json
{
  "$schema": "https://tokencss.com/schema@0.0.1",
  "extends": ["@tokencss/core/preset"]
}
```

Or create your own file from scratch.

```json
{
  "$schema": "https://tokencss.com/schema@0.0.1",
  "extends": ["@tokencss/core"],
  "color": {
    "gray": {
      "0": { "$value": "#f8f9fa" },
      "1": { "$value": "#f1f3f5" },
      "2": { "$value": "#e9ecef" },
      "3": { "$value": "#dee2e6" },
      "4": { "$value": "#ced4da" },
      "5": { "$value": "#adb5bd" },
      "6": { "$value": "#868e96" },
      "7": { "$value": "#495057" },
      "8": { "$value": "#343a40" },
      "9": { "$value": "#212529" }
    }
  },
  "space": {
    "2xs": { "$value": ".25rem" },
    "xs": { "$value": ".5rem" },
    "sm": { "$value": "1rem" },
    "md": { "$value": "1.25rem" },
    "lg": { "$value": "1.5rem" },
    "xl": { "$value": "1.75rem" },
    "2xl": { "$value": "2rem" },
    "3xl": { "$value": "3rem" },
    "4xl": { "$value": "4rem" },
    "5xl": { "$value": "5rem" },
    "6xl": { "$value": "7.5rem" },
    "7xl": { "$value": "10rem" },
    "8xl": { "$value": "15rem" },
    "9xl": { "$value": "20rem" },
    "10xl": { "$value": "30rem" }
  },
  "size": {
    "full": { "$value": "100%" },
    "2xs": { "$value": ".25rem" },
    "xs": { "$value": ".5rem" },
    "sm": { "$value": "1rem" },
    "md": { "$value": "1.25rem" },
    "lg": { "$value": "1.5rem" },
    "xl": { "$value": "1.75rem" },
    "2xl": { "$value": "2rem" },
    "3xl": { "$value": "3rem" },
    "4xl": { "$value": "4rem" },
    "5xl": { "$value": "5rem" },
    "6xl": { "$value": "7.5rem" },
    "7xl": { "$value": "10rem" },
    "8xl": { "$value": "15rem" },
    "9xl": { "$value": "20rem" },
    "10xl": { "$value": "30rem" }
  },
  "width": {
    "screen": { "$value": "100vw" }
  },
  "height": {
    "screen": { "$value": "100vh" }
  },
  "radius": {
    "none": { "$value": "0px" },
    "sm": { "$value": "0.125rem" },
    "default": { "$value": "0.25rem" },
    "md": { "$value": "0.375rem" },
    "lg": { "$value": "0.5rem" },
    "xl": { "$value": "0.75rem" },
    "2xl": { "$value": "1rem" },
    "3xl": { "$value": "1.5rem" },
    "full": { "$value": "9999px" }
  },
  "shadow": {
    "default": {
      "$value": [
        {
          "offset-x": "0px",
          "offset-y": "1px",
          "blur": "3px",
          "spread": "0px",
          "color": "#000",
          "opacity": 0.1
        },
        {
          "offset-x": "0px",
          "offset-y": "1px",
          "blur": "2px",
          "spread": "-1px",
          "color": "#000",
          "opacity": 0.1
        }
      ]
    }
  },
  "font": {
    "sans": {
      "$value": [
        "system-ui",
        "-apple-system",
        "Segoe UI",
        "Roboto",
        "Ubuntu",
        "Cantarell",
        "Noto Sans",
        "sans-serif"
      ]
    }
  },
  "font-size": {
    "xs": { "$value": "0.75rem" },
    "sm": { "$value": "0.875rem" },
    "default": { "$value": "1rem" },
    "lg": { "$value": "1.125rem" },
    "xl": { "$value": "1.25rem" },
    "2xl": { "$value": "1.5rem" },
    "3xl": { "$value": "1.875rem" },
    "4xl": { "$value": "2.25rem" },
    "5xl": { "$value": "3rem" },
    "6xl": { "$value": "3.75rem" },
    "7xl": { "$value": "4.5rem" },
    "8xl": { "$value": "6rem" },
    "9xl": { "$value": "8rem" }
  },
  "font-weight": {
    "thin": { "$value": 100 },
    "extralight": { "$value": 200 },
    "light": { "$value": 300 },
    "normal": { "$value": 400 },
    "medium": { "$value": 500 },
    "semibold": { "$value": 600 },
    "bold": { "$value": 700 },
    "extrabold": { "$value": 800 },
    "black": { "$value": 900 }
  },
  "line-height": {
    "none": { "$value": 1 },
    "tight": { "$value": 1.25 },
    "snug": { "$value": 1.375 },
    "normal": { "$value": 1.5 },
    "relaxed": { "$value": 1.625 },
    "loose": { "$value": 2 }
  },
  "letter-spacing": {
    "tighter": { "$value": "-0.05em" },
    "tight": { "$value": "-0.025em" },
    "normal": { "$value": "0em" },
    "wide": { "$value": "0.025em" },
    "wider": { "$value": "0.05em" },
    "widest": { "$value": "0.1em" }
  },
  "easing": {
    "cubic": {
      "in": { "$value": [0.32, 0, 0.67, 0] },
      "out": { "$value": [0.33, 1, 0.68, 1] },
      "in-out": { "$value": [0.65, 0, 0.35, 1] }
    }
  }
}
```

## Overriding and extending

Anything in your config is deep-merged over the preset — override a single token, add your own groups, or alias existing tokens with `{path.to.token}` references:

```json
{
  "$schema": "https://tokencss.com/schema@0.0.1",
  "extends": ["@tokencss/core/preset"],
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

The preset is the heart of Token CSS: a curated scale system covering colors (11 hues × 10 steps), space and size (`2xs`–`10xl` t-shirt sizing), radius, shadows, fonts, font sizes/weights, line heights, letter spacing, easing curves, and breakpoints. Every token compiles to a predictably named variable: `--{scale}-{name}`, e.g. `--color-blue-6`, `--font-size-2xl`, `--easing-cubic-in-out`.

Color tokens also emit a `-rgb` companion (`--color-blue-6-rgb: 34, 139, 230`) for use inside `rgb()`/`rgba()` with alpha:

```css
.overlay {
  background: rgb(var(--color-blue-6-rgb) / 0.5);
}
```

Breakpoint tokens are emitted as `--media-{name}` variables for use with `@media` via PostCSS or custom tooling.

## Migrating from the 0.x plugins

Earlier versions of Token CSS rewrote shorthand tokens (`background: red.5`) at build time via PostCSS, Vite, and Astro plugins. Those packages have been **removed**: the shorthand is gone in favor of standard `var()` references, and `@inject "tokencss:base"` is replaced by the generated `tokens.css` file. Published 0.x plugin versions remain on npm for existing projects.

## Editor integration

Be sure to install our [Visual Studio Code](https://marketplace.visualstudio.com/items?itemName=tokencss.tokencss-vscode) extension for the best experience.
