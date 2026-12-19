---
id: OPS-92
title: "osm-route-details : emprise des stations de ski, pour nommer une montée qui y finit"
status: open
group: "Parcours : générateur, itinéraire, retouche et traces"
size: "M"
kind: decision
priority: P3
verified: 2026-12-19
---

## Reste à faire

`OPS-92` **osm-route-details : emprise des stations de ski** — une montée qui finit dans une station
(L'Alpe d'Huez, Plateau de Beille, Superbagnères) reste « Montée N » : `ClimbNaming` ne lit pas les
`winter_sports`, parce que le moteur les réduit au centre de leurs nœuds (`ord-graph::named::extract_named`
dans osm-route-details), qui n'est ni à la position ni à l'altitude de l'arrivée de la route (mesure de ledger
`API-282`). La conception est dans [le plan](../../plans/2026-12-19-montees-vers-une-station.md) : le moteur rend
l'empreinte de la station (contour de l'aire, lignes des remontées d'une relation `site=piste`) et l'intervalle
où la trace y est, le backend nomme la montée dont le haut y tombe. Rien n'est codé. Arbitré le 2026-12-19 (§8 du plan) : le lot 0, une mesure sur prototype, se fait et décide
de la suite ; le nom est celui qu'OSM donne à la station ; le cas de Peyragudes se décide après le lot 0.

**Lot 0 fait le 2026-12-19** (§4.1 du plan), sur les 2 738 montées des voyages publics de l'équipe `gaby` et les
extraits Geofabrik : 8 des 12 arrivées en station nommées juste (9 avec 100 m de tolérance autour du contour),
aucun faux nom, à condition d'exiger un dernier kilomètre goudronné et 150 m de dénivelé. Ces deux conditions
ont été réglées sur les montées qu'elles jugent. Le critère du plan n'est pas atteint au sens strict : construire
ou écarter reste à décider (§8, point 4).
