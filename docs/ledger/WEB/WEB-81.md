---
id: WEB-81
title: "GPX à plusieurs traces : profil empilé et synchro faussée (S, priorité basse)"
status: done
size: "S"
group: "Parcours : planificateur, retouche et traces"
e2e: none
recette: none
done: 2026-12-21
---

## Livré

`WEB-81` **GPX à plusieurs traces : profil empilé et synchro faussée** (2026-12-21, sans changement de contrat) — la distance de chaque
trace repartait à 0 : les profils s'empilaient sur le même axe et une plage désignait plusieurs traces. Décision du propriétaire :
enchaîner au site, comme `PolylineIndex` dans l'app et `RouteSampleLookup.chain` au backend. `chainedCoordinates`
(`frontend/src/lib/weatherOnRoute.ts`) décale chaque trace ; le profil, son survol, le zoom et les bornes kilométriques des cartes
(`RouteTrackMap`, `RoutesMapView`) le lisent. Une trace seule garde ses tableaux tels quels. **À ne pas défaire** : `focusRange` lit
une montée dans le repère de sa propre trace, puis la décale. Tests : `weatherOnRoute`, `ElevationChart`, `useMapChartZoomSync`,
`RouteTrackMap`, `RoutesMapView`. Pas vu sur un vrai fichier à plusieurs traces : il n'en existe aucun en production.
