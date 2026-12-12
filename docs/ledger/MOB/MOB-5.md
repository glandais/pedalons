---
id: MOB-5
title: "Exploration de parcours (21)"
status: open
group: "Recette sur une application qui tourne"
kind: recette
priority: P2
e2e: none
recette: android:done ios:todo
verified: 2026-12-12
---

## Reste à faire

`MOB-5` **Exploration de parcours (21)** — reste, sur iOS, le renouvellement du jeton des tuiles : laisser la carte ouverte
plus de quinze minutes, puis la déplacer et zoomer, les nouvelles tuiles doivent arriver. Le simulateur ne s'y prête pas
le 12 décembre 2026 : `axe` y touche, mais ni glissement ni double toucher n'atteignent Flutter. Le reste est vu (voir
« Livré »).

## Livré

Recette Android du 11 décembre 2026 (debug) et du 12 décembre 2026 (**release**, Pixel 6a, pile e2e d'optiplex, 2 696
parcours fictifs recréés en base dans « Grand Peloton ») : la liste annonce « 2 696 parcours » et s'ouvre en lignes
(compact) sur une installation neuve, une recherche à 153 résultats repasse en vignettes ; la carte dessine toute la masse
sans plafond ni pilule de troncature ; toucher un tracé ouvre sa carte (nom, distance, dénivelé) **en release**, sans
`ClassNotFoundException` dans logcat ; le jeton renouvelé au-delà de quinze minutes ramène les tuiles (le 11). Sur iOS
(simulateur, debug) le 12 : liste compacte à 2 696, la masse entière sur la carte, un tracé touché ouvre sa carte.
« Les marqueurs au-dessus de la masse » n'a pas d'objet sur cet écran : `routes_map_view.dart` ne pose sur la carte ni
tracé sélectionné, ni marqueur, ni réticule, seulement la masse ; l'ordre des couches reste garanti par
`PdlMapController.setMassTileUrl` pour un écran qui en poserait.
