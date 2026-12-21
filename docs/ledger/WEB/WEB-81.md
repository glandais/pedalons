---
id: WEB-81
title: "GPX à plusieurs traces : profil empilé et synchro faussée (S, priorité basse)"
status: open
size: "S"
group: "Parcours : planificateur, retouche et traces"
priority: P3
e2e: none
recette: none
kind: code
verified: 2026-12-21
---

## Reste à faire

**Décidé le 2026-12-21** (propriétaire) : enchaîner les traces au site, comme `PolylineIndex` dans l'app : décaler la distance de chaque trace dans le profil, le survol et le zoom. Ni contrat ni fusion à l'import.

`WEB-81` **GPX à plusieurs traces : profil empilé et synchro faussée (S, priorité basse)** —
la distance cumulée de chaque point (`p[3]`) repart à 0 à chaque trace
(`GpxProcessingService.toTrackPoints` reprend `path.getDist()` trace par trace ;
`RouteSampleLookup.chain` doit d'ailleurs ajouter un décalage pour les mettre bout à bout). Le
web aplatit les traces sans ce décalage (`ElevationChart.tsx`, `useMapChartZoomSync`, l'index
de survol de `RouteTrackMap`) : les profils s'empilent sur le même axe et une plage de
distances désigne plusieurs traces à la fois. L'app, relue le 2026-12-16, n'a pas ce défaut :
son profil et son réticule passent par `PolylineIndex`, qui enchaîne les traces. Les km écrits
d'une montée sont justes sur les deux clients depuis `MOB-265` ; l'axe du profil du site, son
survol et le zoom sur une montée restent à trancher ici. Non reproduit sur un vrai
fichier, et aucun cas en prod : 0 parcours à plus d'une trace sur 5 527 au 16 octobre 2026, et 0 sur 4 041 parcours ayant une trace le 2026-12-20 (lecture seule de `gpx_tracks` en production). `ElevationChart.tsx` aplatit toujours les traces (`flatMap`) sans décalage.
L'import d'un fichier à plusieurs `<trk>` reste possible (`tracksAsPaths`). À trancher :
enchaîner côté client comme `RouteSampleLookup`, côté API (contrat), ou fusionner les traces
à l'import comme le fait déjà `GpxTrackMerger` (`API-112`) pour une fusion explicite.
`trackDistanceRange` traite déjà chaque trace à part (`WEB-80`). Aucun code avant ce choix
(`kind: decision`).
