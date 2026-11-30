---
id: BRAND-12
title: "Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes"
status: open
size: "M"
kind: code
priority: P2
verified: 2026-11-30
---

## Reste à faire

`BRAND-12` **Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes** —
les tracés des cartes web et mobile se confondent avec les fonds, ce que l'inventaire du
2026-11-30 a mesuré (pixels des fonds sur Grenoble, couleurs des styles) :

- **Les palettes reprennent les teintes des fonds** : vert forêt (parcours n° 0 `#566B13`, terre,
  vent de dos), orange et rouge des routes IGN, SCAN 25 et Michelin (gravier, vent de face, pente),
  bleu de l'eau (bleu neutre), violet des pistes cyclables IGN (sentier) ; sur satellite, les
  couleurs sombres (`#1d32a8` de la carte de tous les parcours) disparaissent.
- **Aucun tracé principal n'a de liseré**, et tous sont translucides (0,8, 0,5 hors sélection au
  mobile) : le sol se mélange à leur couleur. Seuls le générateur web et la portion modifiée de la
  retouche web en ont un.
- **La couleur d'un même rôle change selon la carte** : tracé seul `#4F46E5` au planificateur
  (`RoutePlanner.tsx`, `RoutePlannerMiniMap.tsx`), `#1d32a8` sur la carte de tous les parcours
  (`mapConstants.ts`), `#4b9ef1` sur la fiche, `#228BE6` au mobile (`mapTrack`).
- **L'ombrage est posé au-dessus de tout le fond** : sans `beforeId` au web
  (`components/map/Terrain3D.tsx`), il passe même au-dessus d'un tracé déjà affiché quand on
  l'active ; au mobile (`pdl_map_controller.dart`, `_addHillshadeLayer`) il reste sous les tracés
  mais couvre noms de lieux, routes et eau. Sa lumière `#FFFFE4` voile les satellites (`#273926` →
  `#697666`) et éclaircit tout le fond sombre (`#1d3a22` → `#566859`–`#8a9784`) ; il double
  l'estompage déjà présent dans SCAN 25 et Michelin.
- **La retouche mobile** dessine la portion modifiée (orange, 8 px) **sous** le parcours retouché
  bleu de même largeur (`pdl_map_controller.dart:865-872`) : à voir sur un appareil.

Ce qui reste :

1. Un générateur sur le modèle de `scripts/generate-brand-colors.mjs` : `contracts/map-colors.yaml`
   → constantes TS et Dart (ton du fond, rôles, jeux, rampe de pente, géométrie des traits).
2. Le brancher dans les 9 cartes web et les cartes mobiles, en retirant les couleurs codées en dur
   (`#4F46E5`, `#10B981`, `ROUTE_COLORS`, `ROUTE_LINE_COLOR`, `CHANGED_COLOR`, `NEUTRAL_COLOR`,
   `kMultiTrackPalette`, `slopeNeutral`, `mapTrack`…) ; le ton vient du fond (`isDarkBasemap`), pas
   du thème.
3. Le liseré sous chaque tracé, à opacité 1.
4. L'ombrage inséré sous la première couche de routes ou de noms du style, adouci (ombre seule) sur
   les satellites et sur le fond sombre ; à discuter pour SCAN 25 et Michelin.
5. `node scripts/check-map-colors.mjs` en CI.

## Livré

Le 2026-11-30, la palette déclarative et son vérificateur, non branchés :

- `contracts/map-colors.yaml` : deux tons de fond (clair : Route, Gravel, OSM, IGN, SCAN 25,
  Michelin ; sombre : variantes sombres et satellites), un liseré par ton, les rôles (tracé seul,
  carte de tous les parcours et survol, tracé estompé, portion modifiée, ligne fantôme, départ,
  arrivée, curseur), 7 couleurs de parcours (choisies par recherche exhaustive dans les nuances
  Mantine : écart minimal 21 en ΔE00, 8 pour un daltonien ; au-delà de 7, tireté), revêtement, vent,
  rampe de pente par paliers et la géométrie des traits.
- `contracts/map-basemap-samples.yaml` : les teintes mesurées de chaque fond, avec et sans ombrage,
  et les couleurs de leurs routes et chemins.
- `scripts/check-map-colors.mjs` (calculs dans `scripts/lib/color-math.mjs`) : contraste avec le
  liseré, part de la carte où le tracé ne se détache pas, ressemblance avec un trait du fond,
  séparation des couleurs affichées ensemble (vision normale, protanopie, deutéranopie), et
  **alignement** des jeux revêtement et vent sur les familles de `brand-colors.yaml`. 0 erreur,
  25 avertissements (des routes des fonds de même teinte, que le liseré sépare ; quatre de
  daltonisme, compensés par la forme ou la légende).
- Les badges suivent la carte : `TrackSurface` passe `PAVED_ROUGH` de jaune à indigo, `DIRT` de vert
  à rouge (terre battue), `OFF_NETWORK` de gris à teal ; le jeton mobile `mapSurfaceOffNetwork`
  disparaît. Le vent garde ses familles : en bleu, le dos se confondrait avec le bleu neutre d'un
  tronçon sans prévision. Couvert par `trackSurface.test.ts` et `track_surface_stroke_test.dart`.
