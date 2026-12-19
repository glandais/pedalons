---
id: OPS-92
title: "osm-route-details : emprise des stations de ski, pour nommer une montée qui y finit"
status: open
group: "Parcours : générateur, itinéraire, retouche et traces"
size: "M"
kind: code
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
où la trace y est, le backend nomme la montée dont le haut y tombe. Rien n'est codé. Le lot 0 du plan est une
mesure qui décide de la suite, et trois arbitrages attendent l'utilisateur (§8 du plan).
