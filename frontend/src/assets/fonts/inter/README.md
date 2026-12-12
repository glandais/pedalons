# Inter, served by the site

The site's only typeface (docs/BRANDING.md §4.1, ledger `WEB-170`), declared by
[`src/fonts.css`](../../../fonts.css) and preloaded by [`index.html`](../../../../index.html).

## Provenance

- Package: [`@fontsource-variable/inter`](https://fontsource.org/fonts/inter) **5.3.1**, `files/`
  copied unchanged — Inter **4.001**, the version the app embeds (`mobile/assets/fonts/inter/`).
- Licence: SIL Open Font License 1.1, [`OFL.txt`](OFL.txt) (the package's `LICENSE`).
- Copied rather than depended upon: the `@font-face` rules are ours, and a font update changes the
  look of every page, so it should be a deliberate move, not a Dependabot bump.

## What is kept

| File | Axis | Style | Subset |
|---|---|---|---|
| `inter-latin-wght-normal.woff2` | `wght` 100–900 | normal | `latin` (preloaded) |
| `inter-latin-ext-wght-normal.woff2` | `wght` 100–900 | normal | `latin-ext` |
| `inter-latin-wght-italic.woff2` | `wght` 100–900 | italic | `latin` |
| `inter-latin-ext-wght-italic.woff2` | `wght` 100–900 | italic | `latin-ext` |

One variable file per subset and style holds every weight the theme uses (400, 500, 600, 700).
`latin-ext` and the italics are only downloaded by a page that needs them (`unicode-range`, style).
Not kept: Cyrillic, Greek, Vietnamese, the `opsz` axis (Inter Display) and the static weights.

## Updating

```bash
mkdir -p .fontpkg && cd .fontpkg            # a scratch folder inside the checkout
npm pack @fontsource-variable/inter@<version>
tar xzf fontsource-variable-inter-*.tgz
cp package/files/inter-latin{,-ext}-wght-{normal,italic}.woff2 ../frontend/src/assets/fonts/inter/
cp package/LICENSE ../frontend/src/assets/fonts/inter/OFL.txt
cd .. && rm -rf .fontpkg
```

Then carry the `unicode-range` values of the package's `wght.css` and `wght-italic.css` over to
`src/fonts.css`, update the version above, and run `pnpm test run src/fonts.test.ts`.
