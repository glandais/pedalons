---
id: BRAND-12
title: "Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes"
status: open
size: "M"
kind: recette
priority: P2
recette: browser:done android:todo ios:todo
verified: 2026-12-09
---

## Reste à faire

`BRAND-12` **Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes** — le
code est livré (ci-dessous) ; il reste à le **voir** :

1. **Recette des tracés** dans un navigateur et sur les deux téléphones (`recette: browser android ios`) :
   un tracé seul, plusieurs parcours (le 8e tireté), la carte de tous les parcours et son survol, la
   retouche (origine, proposition retenue, portion modifiée au-dessus), le générateur, le planificateur
   (ligne droite en tiretés, mini-carte), le mode Météo, et sur chaque fond : Route, Gravel, OSM, IGN,
   SCAN 25, Michelin, les trois satellites et Route sombre. La barre d'une fiche de groupe ou d'étape a
   la couleur de son tracé sur un fond clair comme sur un satellite.
2. **Recette de l'ombrage déclaré** (livré le 2026-12-01, ci-dessous) dans un navigateur et sur les deux
   téléphones : activer l'ombrage avec un tracé affiché (il reste dessous), changer de fond ombrage actif,
   SCAN 25 et Michelin grisés ; puis refaire la mesure des fonds ombrés (`areas.shaded` de
   `contracts/map-basemap-samples.yaml`, même méthode) et repasser `check-map-colors.mjs`.
3. ~~**Retouche mobile**~~ : vue le 8 décembre 2026 sur un Pixel 6a (fond Route sombre), la portion modifiée passe bien
   au-dessus du parcours retouché. Le générateur y a été vu aussi.

**Vu le 8 décembre 2026 dans un navigateur** (Chromium, pile e2e) : un parcours seul et une sortie de neuf groupes (8e et
9e tiretés) sur Route et Gravel clairs et sombres, OSM, IGN, SCAN 25, Michelin et les satellites IGN et Esri (le troisième
n'est pas servi sur cette pile). Le parcours seul a aussi été vu ombrage actif : il reste au-dessus, SCAN 25 et Michelin ne
changent pas. Restent dans un navigateur : la carte de tous les parcours et son survol, la retouche, le générateur, le
planificateur, le mode Météo, le changement de fond ombrage actif et la nouvelle mesure des fonds ombrés ; et tout le
point 1 et le point 2 sur les deux téléphones.

**Vu le 9 décembre 2026 dans un navigateur** (staging `99a0540`) : la carte de tous les parcours et son survol, la retouche, le
générateur, le planificateur, le mode Météo, et sept fonds changés l'un après l'autre ombrage actif (SCAN 25 et Michelin grisés).
Deux défauts : la mini-carte sans tracé (`WEB-296`) et les tiretés perdus en mode Pente (`WEB-298`). Restent la nouvelle mesure des fonds
ombrés et les deux téléphones.

## Livré

**Corrigé le 8 décembre 2026, vu en recette** : sur un fond satellite choisi d'avance, les barres des fiches de groupe et
d'étape gardaient au chargement les couleurs du fond clair, si bien que le bleu désignait un groupe dans la liste et un
autre sur la carte. La préférence de fond était lue dès le premier rendu, alors que le serveur avait rendu la palette
claire, et React ne corrige pas une couleur à l'hydratation. `mapStyleStore` part désormais de l'état du serveur et prend
les préférences juste après : ne pas les relire dans l'état initial (`mapStyleStore.test.ts`).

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

Le 2026-12-01, l'ombrage déclaré par fond de carte (contrat `16.18.0`) :

- `MapStyleDto` gagne `hillshade` (`HillshadeMode` : `FULL`, `SHADOW`, `NONE`, `FULL` par défaut),
  `darkHillshade` (mode de la variante sombre, nul = le même) et `hillshadeBelow` (couche sous laquelle
  insérer). Valeurs : Route et Gravel `full` / `shadow` en sombre, sous `slot-below-streets` ; IGN plan
  `full`, sous `oro - courbe et cuvette maitresse` ; satellites IGN et Esri et OSM `shadow` ; SCAN 25 et
  Michelin `none`. Test : `ConfigMapSettingsTest.getConfig_shouldDeclareHowEachBasemapTakesTheHillshade`.
- Mode effectif : `(rendu sombre && darkHillshade != null) ? darkHillshade : hillshade`. `SHADOW` rend la
  lumière transparente, `NONE` n'ajoute aucune couche et désactive l'interrupteur « Ombrage » (préférence
  conservée, aide « Relief déjà dessiné sur cette carte »).
- Placement, même règle web et mobile : l'ancre si présente, sinon sous la première couche qui n'est ni
  `background`, `fill`, `raster` ni `hillshade`, sinon au sommet. Les tracés restent au-dessus. Web :
  `hillshadeLayer.ts` (testé par `hillshadeLayer.test.ts`), `Terrain3D` replace la couche au `styledata`
  (`moveLayer` seulement si elle n'est pas déjà sous la cible, sinon boucle). Mobile :
  `pdl_hillshade_placement.dart` (`pdl_hillshade_placement_test.dart`).

Le 2026-12-01, les palettes branchées (contrat d'API inchangé ; plan archivé
`docs/plans/archive/2026-12-01-brand-12-palette-traces.md`, décisions D1 à D12) :

- **Générateur** : `scripts/generate-map-colors.mjs` (calculs communs dans `scripts/lib/`) tire de
  `contracts/map-colors.yaml` `frontend/src/lib/mapColors.generated.ts` et
  `mobile/lib/core/theme/map_colors.generated.dart`. `pnpm generate-map-colors` est dans `pnpm check` et
  la CI échoue si l'on modifie le YAML sans régénérer ; `check-map-colors.mjs` y tourne aussi. Le YAML
  gagne `stroke.trackMini`. Tests : `mapPalette.test.ts`, `map_palette_test.dart`.
- **Le ton vient du fond rendu, jamais du thème** (D2) : web `useMapPalette()`, mobile
  `ResolvedMapStyle.tone`, passé en `tone` **obligatoire** à `PdlMap` et `PdlMapHero`. Le profil et la
  bande de vent suivent le thème (D5), les échantillons (pastille, barre d'une fiche) le fond (D6).
- **Liseré opaque sous chaque tracé** (D3, D4), opacité 1 partout : web `TraceLayers` (liseré, trait,
  tireté), mobile `PdlMapController` (`-casing`, trait, `-dash`). Tests : `TraceLayers.test.tsx`,
  `RouteTrackMap.test.tsx`, `RoutesTileMap.test.tsx`, `RouteRetouchMap.test.tsx`,
  `pdl_map_controller_test.dart` (couche `-casing`, `changed` au-dessus du sélectionné, tracé seul à
  6 dp), `pdl_mass_layer_test.dart`.
- **Branchement** : cartes de parcours, de tous les parcours, du générateur, de la retouche, du
  planificateur et de sa mini-carte, des démonstrations ; au mobile les cartes de sorties, de voyages,
  de parcours, de retouche, de générateur, d'aperçu GPX, de carte vierge et d'annonce. `multiTrack` à 7
  couleurs puis tireté (carte, fiche et case de la feuille des couches). Plus aucune couleur de tracé dans
  un composant : `NEUTRAL_COLOR`, `getColorFromGradient`, `ROUTE_COLORS`, `ROUTE_LINE_COLOR`,
  `CHANGED_COLOR`, `TRACK_SURFACE_SHADES`, `relativeWindStrokeColors`, `#4F46E5`, `#10B981` côté web ;
  `mapTrack`, `mapSurface*`, `mapArrow*`, `kMultiTrackPalette`, `multiTrackColor`, `slopeColor` global,
  `TrackSurfaceStroke`, `RelativeWindStroke`, `PdlMapTrack.emphasized`, `PdlMap.massTileColor` côté
  mobile sont supprimés. Les couleurs de pente, de revêtement et de vent des fonctions du mobile
  prennent une `MapPalette` obligatoire.
- **Retouche** (D9) : origine `trackMuted`, proposition retenue `track`, portion modifiée `trackChanged`
  dessinée en dernier, aux deux clients — corrige la retouche mobile qui la peignait **sous** le parcours
  retouché. Générateur (D10) : propositions en `multiTrack`.
- **Décisions à ne pas défaire** : le tracé seul fait 6 (liseré 2) et non 8, `trackSelected` ne sert que
  parmi plusieurs tracés (D11) ; au planificateur, une ligne droite garde la couleur et la largeur du
  tracé **en tiretés**, `trackGhost` n'est que la ligne fantôme d'un glissement ; une seule image de
  chevron au web, le générateur refuse un écart entre les deux tons (D12) ; un 8e parcours reste plein en
  mode Météo (la couleur y dit le vent).
- **Docs** : `docs/BRANDING.md` §3.6 à §3.8 et §9, `docs/design-system/project/` (`cartographie.md`,
  `tokens.json` ; l'artefact claude.ai reste à republier, ledger `BRAND-11`), `CLAUDE.md`. Le planificateur
  embarqué du mobile (`mobile/assets/planner/`) est reconstruit.
- Reste ouvert : la recette ci-dessus.
