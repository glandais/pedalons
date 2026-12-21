---
id: BRAND-14
title: "Plusieurs tracés : un tour de palette sur deux en tiretés"
status: done
done: 2026-12-21
size: "XS"
e2e: none
---

## Livré

`BRAND-14` **Plusieurs tracés : un tour de palette sur deux en tiretés** (2026-12-21) — au-delà du 7e tracé, tout
restait en tiretés, même après un tour complet. `multiTrackStroke` (site `lib/mapPalette.ts`, app
`core/theme/map_palette.dart`) alterne : 1 à 7 pleins, 8 à 14 en tiretés, 15 à 21 pleins, etc. La carte, la légende,
les fiches, les barres et les profils la suivent, puisqu'ils lisent tous cette fonction. Le 15e tracé a donc le trait
du 1er : il n'y a que 14 traits distincts. Tests : `mapPalette.test.ts`, `map_palette_test.dart`. Charte :
BRANDING.md §3.7.
