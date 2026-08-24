# breezecss — Architecture Review

Reviewed: `rewrite` branch (PR #1), commit `dab2fda`.
Baseline confirmed green before review: `pnpm test` (30/30), `pnpm typecheck`, `pnpm lint`.
All defects marked **confirmed** were reproduced against the built `dist/` output, not just read from source.

## Overall assessment

The rewrite is **well executed for its size**. The single-package, CLI-first structure is the right call: the modules are small and readable (`tokens.ts` 239 LOC, `css.ts` 145, `config.ts` 80, `vite.ts` 77), there is a clean normalize → resolve → serialize pipeline, the build is fully self-contained (dlv bundled, zero runtime deps, ~52 kB unpacked), and the regression tests show the team has already been bitten by — and fixed — the aliasing/mutation class of bugs.

Main weaknesses, in order of severity:

1. **Error handling philosophy is "fail silently or fail cryptically."** Bad input produces a stack overflow, a bare `TypeError`, literal `undefined` in CSS, or silently wrong values — never a message that names the offending token or file. For a config-driven tool this is the biggest DX risk.
2. **A few genuine correctness bugs** in shadow/color serialization and composite-token resolution (all confirmed below).
3. **Vocabulary drift between modules**: `font-leading`/`font-tracking` vs `line-height`/`letter-spacing` are used inconsistently across `types.ts`, `tokens.ts`, `categorize.ts`, and the preset — silently breaking VS Code completions/hover for those scales.
4. **The public API surface is whatever `export *` produced** — internals (`flatten`, `deepMerge`, `serializeToken`…) are public, while the `Token`/`Scale` types consumers need are not exported.
5. **The VS Code extension has not kept up with the rewrite** and has real bugs (astro-only providers, config resolved from the wrong directory, no reload).

---

## Blockers before publish

### B1. Composite `$value` is mutated across resolutions — re-running the resolver corrupts the config

**Confirmed.** `resolveToken` shallow-clones the token (`{ ...found }`), but `deriveTokenValueFromCustomType` (`tokens.ts:147`) mutates `token.$value`'s composite objects in place — which are still shared with the caller's config. Second `resolveTokens(config)` on the same object double-wraps values: `x: { $value: { $value: "1px", ... } }`. This contradicts the "never mutates the shared config" comment and breaks `build({ config })` reuse, the Vite plugin's inline-`config` regenerate path, and the VS Code scanner (which calls `resolveTokensByScale` on the same config per keystroke).
**Fix:** deep-copy `$value` before composite expansion (or clone per-entry inside `resolveCompositeValue`). Add a double-resolve regression test.
**Effort:** S · **Files:** `packages/cli/src/tokens.ts`, `packages/cli/test/regressions.test.ts`

### B2. Circular aliases and circular `extends` crash with `RangeError` / cryptic errors

**Confirmed.** `a → {b} → {a}` → `Maximum call stack size exceeded` (`resolveToken` recurses with no cycle guard or depth limit). Same for `resolveExtends` on mutually-extending files (`config.ts:37`). A missing custom typedef (`$type: "{typo.path}"`) crashes with `TypeError: Cannot read properties of undefined (reading '$value')` (`tokens.ts:148`). A missing extends file surfaces a raw `ENOENT`; malformed JSON a bare `SyntaxError` with no file path.
**Fix:** track the resolution stack in `resolveToken`/`resolveExtends` and throw errors that name the token path / file and the cycle. Wrap `loadJson` with path context.
**Effort:** M · **Files:** `packages/cli/src/tokens.ts`, `packages/cli/src/config.ts`, `packages/cli/test/`

### B3. `serializeShadow` emits literal `undefined` for missing `spread` (and concatenated `var()`s)

**Confirmed.** A shadow without `spread` produces `--shadow-sm: 0px 1px 2px undefined rgba(0, 0, 0, 1);` (`css.ts:76-83` — the loop iterates `["offset-x","offset-y","blur","spread"]` unconditionally and stringifies missing keys). Additionally, consecutive aliased parts emit `var(--a)var(--b)` with no separating space (the `var()` branch doesn't prepend a space).
**Fix:** skip undefined parts, normalize spacing (join with `" "` instead of ad-hoc concatenation).
**Effort:** S · **Files:** `packages/cli/src/css.ts`, `packages/cli/test/css.test.ts`

### B4. `-rgb` companion is silently wrong for non-hex colors

**Confirmed.** `--color-brand: oklch(0.7 0.1 250)` gets `--color-brand-rgb: 0, 0, 0;` — `hexToRGBList` never validates its input (`css.ts:103`). Named colors, `rgb()`, `hsl()`, `oklch()` all silently produce `0, 0, 0` or `NaN` noise. Wrong CSS that ships unnoticed is worse than an error.
**Fix:** only emit `-rgb` when the value parses as hex (and skip/warn otherwise), or document hex-only and throw on anything else.
**Effort:** S · **Files:** `packages/cli/src/css.ts`, `packages/cli/test/`

### B5. npm tarball ships without README.md or LICENSE

**Confirmed** via `npm pack --dry-run` (16 files). `files` in `packages/cli/package.json` doesn't include them and neither exists in the package directory — npm only auto-includes them from the package root. Result: empty npm package page and no shipped license text. Also: root `package.json` carries a dead `exports`/`types` block pointing at a root `./dist` that doesn't exist (copy-paste from the CLI package) — harmless for a private package but confusing.
**Fix:** add `packages/cli/README.md` + `LICENSE` (or symlinks/copies at pack time); add `repository`/`homepage`/`bugs`/`engines` metadata; delete the root `exports` block.
**Effort:** S · **Files:** `packages/cli/package.json`, `packages/cli/README.md`, `packages/cli/LICENSE`, root `package.json`

### B6. README links point at deleted paths

`README.md:153` and `:178` link to `packages/core/preset/token.config.json`, which no longer exists (now `packages/cli/...`). First thing new users click.
**Effort:** S · **Files:** `README.md`

---

## Should have

### S1. Scale vocabulary drift: `font-leading` vs `line-height`

`types.ts` `Scale` has `font-leading`/`font-tracking` (not `line-height`/`letter-spacing`); `tokens.ts`'s scale set has the reverse; `categorize.ts` maps the `line-height` property to scale `font-leading`; the preset tags tokens `com.breezecss.scale: "line-height"`. Net effect: `resolveTokensByScale` returns `line-height` scales, while the VS Code extension and `tokens()` helper look up `font-leading` — **hover/completion/decorators never match for line-height and letter-spacing**, and the `Scale` cast in `resolveTokensByScale` is type-unsound. Pick one vocabulary (recommend matching the preset: `line-height`, `letter-spacing`) and align all four files + the semantic-token modifiers in the extension.
**Effort:** M · **Files:** `packages/cli/src/types.ts`, `tokens.ts`, `categorize.ts`, `preset/token.config.json`, `packages/vscode/src/features/semantic-tokens.ts`

### S2. `categorize`'s module-level cache ignores the config

`categorize.ts:138` caches by `property:value` only. Two different configs in one process (VS Code multi-root, or the `tokens()` helper after a config change) get stale categorizations. The cache also grows unboundedly in long-lived processes. Key the cache by the `ctx.scales` identity (WeakMap) or move it onto a per-config object.
**Effort:** S · **Files:** `packages/cli/src/categorize.ts`

### S3. VS Code extension lags the rewrite

- `completion-items.ts` and `hover.ts` register providers with `{ language: "astro" }` only — no CSS/HTML/Vue/Svelte support, contradicting `isSupportedDoc` (semantic tokens were fixed for all languages in `d582610`; these weren't).
- `extension.ts:17` loads config from `dirname(doc.fileName)` of the _first active editor_ — any file deeper than the project root silently falls back to the default preset. Use `workspace.getWorkspaceFolder` and search up (or from the workspace root).
- No file watcher on `token.config.json`/`package.json`; `Scanner.updateConfig` exists but is never called.
- `hover.ts:44` dereferences `scales[match.scale][match.value]` without a guard → throws when a scale key is missing.
  **Effort:** M · **Files:** `packages/vscode/src/extension.ts`, `features/completion-items.ts`, `features/hover.ts`, `scanner.ts`

### S4. Vite plugin robustness

- Watch list covers only `token.config.json` + `package.json` — changes to relative `extends` files (`"./base.json"`) don't regenerate.
- `regenerate()` inside the watcher has no try/catch → an invalid config during editing crashes the dev server (unhandled rejection).
- No `add`/`unlink` handling (config created after server start is ignored).
- Verify the documented `import "virtual:breezecss"` from JS end-to-end in a real app: the resolved id `\0virtual:breezecss` has no `.css` suffix, so Vite's CSS pipeline may not pick it up; the convention is a `.css`-suffixed (or `?`-query) resolved id. Only the CSS-`@import` path is covered by tests.
  **Effort:** M · **Files:** `packages/cli/src/vite.ts`, `packages/cli/test/vite.test.ts`

### S5. `tokens()` JS helper is half-broken and shouldn't be public as-is

`index.ts:14` calls `categorize(key, value, { scales: {} })`. For compound properties in the `properties` map (`width`, `border`, `box-shadow`, `size`…), categorize iterates `ctx.scales` — empty — so it never matches; only simple property→scale mappings work. Either pass real resolved scales, or deprecate/remove the helper (it's legacy from the PostCSS era and undocumented in the README).
**Effort:** S · **Files:** `packages/cli/src/index.ts`, `packages/cli/src/categorize.ts`

### S6. Curate the public API surface and export the types

`index.ts` does `export *` from four modules, making `flatten`, `deepMerge`, `resolveExtends`, `serializeToken`, `hexToRGBList`-adjacent helpers, etc. public API you must now support semver-wise. Meanwhile `Token` and `Scale` — the types appearing in every public signature — are not re-exported, so consumers can't `import type { Token } from "breezecss"`. Also: `"./vite"` in the exports map lacks an explicit `types` condition (works today via TS extension substitution, but `attw`/`publint` will flag it).
**Fix:** explicit named exports for the intended surface (`build`, `loadConfig`, `normalizeTokens`, `resolveTokens`, `serializeTokensToCSS`, `pathToVarName`, vite plugin, types), add `"types"` to the `./vite` export, run `publint` + `attw` in CI.
**Effort:** S · **Files:** `packages/cli/src/index.ts`, `packages/cli/package.json`, `.github/workflows/ci.yml`

### S7. Test the failure modes, not just the happy path

30 tests pass, but coverage is almost entirely golden-path. Missing: invalid JSON, missing extends file, circular alias/extends, unknown typedef, shadow variants (no spread/opacity, aliased parts), non-hex colors, `tokens()` helper, `getTokensForProperty`, double-`build()` on one config, CLI arg edge cases (`--out` as last arg). The css test is one 370-line snapshot — a per-scale table test would localize failures better.
**Effort:** M · **Files:** `packages/cli/test/`

### S8. Release workflow's VS Code publish step is broken

`release.yml:46-48` does `rm -rf node_modules && npm i` in `packages/vscode`, then runs the build — but `esbuild` is **not a declared dependency** of the vscode package (the workspace build only succeeds via pnpm hoisting — **confirmed** phantom resolution to `node_modules/.pnpm/esbuild@0.28.2`). Under npm there is no esbuild to `require` → build fails at publish time. Also: `sleep 5s` after npm publish is a propagation race, and `vsce publish --target <9 targets>` is meaningless without platform-specific binaries.
**Effort:** S · **Files:** `packages/vscode/package.json`, `.github/workflows/release.yml`

---

## Nice to have

### N1. Decide on DTCG 2025.10 alignment while still pre-1.0

Current divergences (all deliberate legacy, but cheapest to fix now): `dimension` values as strings (`"1rem"` vs `{ value, unit }` objects); `font` vs `fontFamily`; `cubic-bezier` vs `cubicBezier`; shadow keys `offset-x`/`offset-y` + non-standard `opacity` vs `offsetX`/`offsetY`/`inset`; `media` as a `$type` (not a DTCG concept — fine as a documented extension, but say so); two parallel shadow vocabularies (preset `shadow` type vs legacy `$types` typedefs with `x`/`y`, which `serializeToken` silently drops from CSS — **confirmed** via the scales fixture emitting zero shadow variables). A stated policy — "DTCG 2025.10 with these documented extensions" — is more valuable than full compliance.
**Effort:** M/L · **Files:** `packages/cli/src/tokens.ts`, `css.ts`, `types.ts`, `preset/token.config.json`, `README.md`

### N2. CLI polish

`--watch` (the README's prebuild story means no rebuild-on-save without the Vite plugin), `--version`, arg validation (`--cwd` as the last arg silently eats nothing; `--cwd --out x` eats `--out` as the value), and `--help` mention of the config-lookup order.
**Effort:** S/M · **Files:** `packages/cli/src/cli.ts`

### N3. Small correctness/robustness cleanups

- `deepMerge` (`config.ts:22`): guard `__proto__`/`constructor` keys (bracket assignment pollutes the result's prototype for hostile configs).
- `flatten` (`tokens.ts:42`): skip unknown `$`-prefixed group keys instead of recursing into them (future `$`-extensions at group level would leak phantom tokens).
- `resolveTokens` (`tokens.ts:61-64`): dead duplicate assignment (`if (typeof …) result[…] = token;` immediately overwritten).
- `categorize.ts:145-152`: custom-property normalization happens twice; cache key computed before normalization (`--m` and `m` cached separately).
- `Token.$value` type (`types.ts:2`) doesn't admit composite object values (shadows) — the public type lies about the main composite case.
  **Effort:** S · **Files:** as listed

### N4. Demo refresh

`demo` pins `astro ^1.2.4` (2022) and commits the generated `demo/public/tokens.css` (also regenerated by `prebuild` — pick one). A current Astro (or plain Vite) demo would dogfood the plugin path too.
**Effort:** S · **Files:** `demo/`

### N5. Docs & schema

Document the `media` limitation more prominently (custom properties can't be used in `@media` without a custom-media transform — the README mentions tooling but users will try `var()` directly); document the `tokens()` helper's fate (S5); consider shipping the `.vscode/schemas/dtcg-format.schema.json` in the published package (or a `$schema` URL) so users get editor validation outside this repo. The scales test fixture still references a personal gist `$schema` URL.
**Effort:** S · **Files:** `README.md`, `packages/cli/test/fixtures/`, `packages/cli/package.json`
