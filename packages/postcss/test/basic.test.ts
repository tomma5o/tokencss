import { expect, test } from "vitest";
import { setup } from "./test-utils";
import tokencss from "../src/index";

test("basic transform", async () => {
  const { postcss } = setup();
  const { css } = await postcss.run("div { color: red }", {
    plugins: [tokencss({ config: { color: { $type: "color", red: { $value: "#F00" } } } })],
  });
  expect(css).toContain("var(--color-red)");
});

test("rgb transform", async () => {
  const { postcss } = setup();
  const { css } = await postcss.run("div { color: rgb(red / 50%) }", {
    plugins: [tokencss({ config: { color: { $type: "color", red: { $value: "#F00" } } } })],
  });
  expect(css).toContain("rgb(var(--color-red-rgb)");
});

test('@inject "tokencss:base"', async () => {
  const { postcss } = setup();
  const { css } = await postcss.run('@inject "tokencss:base";', {
    plugins: [tokencss({ config: { color: { $type: "color", red: { $value: "#F00" } } } })],
  });
  expect(css).toBe(`:root {
  --color-red: #F00;
  --color-red-rgb: 255, 0, 0;
  --tokencss: 1;
}`);
});

test("@media token", async () => {
  const { postcss } = setup();
  const { css } = await postcss.run("@media (sm) {}", {
    plugins: [tokencss({ config: { media: { sm: { $value: "(min-width: 640px)" } } } })],
  });
  expect(css).toBe(`@media (min-width: 640px) {}`);
});

test("@media generated vars", async () => {
  const { postcss } = setup();
  const { css } = await postcss.run('@inject "tokencss:base"', {
    plugins: [
      tokencss({
        config: {
          media: { sm: { $value: "(min-width: 640px)" }, md: { $value: "(min-width: 820px)" } },
        },
      }),
    ],
  });
  expect(css).toBe(`:root {
  --media-sm: (min-width: 640px);
  --media-md: (min-width: 820px);
  --tokencss: 1;
  --tokencss-media: var(--media-sm), var(--media-md);
}`);
});

test('@inject "tokencss:container"', async () => {
  const { postcss } = setup();
  const { css } = await postcss.run('@inject "tokencss:container"', {
    plugins: [
      tokencss({
        config: {
          media: { sm: { $value: "(min-width: 640px)" }, md: { $value: "(min-width: 820px)" } },
        },
      }),
    ],
  });
  expect(css).toBe(`.container {
  width: calc(100% - calc(var(--container-margin-inline, 0.75rem) * 2));
  max-width: calc(var(--container-max-width, 100%) - calc(var(--container-margin-inline, 0.75rem) * 2));
  padding-right: var(--container-padding-inline, 0);
  padding-left: var(--container-padding-inline, 0);
  margin-right: auto;
  margin-left: auto;
}
@media (min-width: 640px) {
  :root { --container-max-width: 640px; }
}
@media (min-width: 820px) {
  :root { --container-max-width: 820px; }
}`);
});

test("sizes", async () => {
  const { postcss } = setup();
  const { css } = await postcss.run("div { width: lg }", {
    plugins: [tokencss({ config: { size: { lg: { $value: "2rem" } } } })],
  });
  expect(css).toContain("var(--size-lg)");
});

test("legacy value/type keys still work", async () => {
  const { postcss } = setup();
  const { css } = await postcss.run("div { color: red }", {
    plugins: [tokencss({ config: { color: { type: "color", red: { value: "#F00" } } } })],
  });
  expect(css).toContain("var(--color-red)");
});
