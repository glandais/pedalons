---
id: OPS-92
title: "osm-route-details : emprise des stations de ski, pour nommer une montée qui y finit"
status: out
---

## Écarté

`OPS-92` **osm-route-details : emprise des stations de ski** — écarté par l'utilisateur le 2026-12-19, après la
mesure sur prototype. Une montée qui finit dans une station (L'Alpe d'Huez, Plateau de Beille, Superbagnères)
reste « Montée N » : `ClimbNaming` ne lit pas les `winter_sports`, que le moteur réduit au centre de leurs
nœuds (`ord-graph::named::extract_named` dans osm-route-details), ni à la position ni à l'altitude de l'arrivée
de la route (mesure de ledger `API-282`).

La conception est dans [le plan archivé](../../plans/archive/2026-12-19-montees-vers-une-station.md) : le moteur
rendrait l'empreinte de la station (contour de l'aire, lignes des remontées d'une relation `site=piste`) et
l'intervalle où la trace y est, le backend nommerait la montée dont le haut y tombe. Rien n'a été codé.

**Pourquoi** : le lot 0 (§4.1 du plan), sur les 2 738 montées des voyages publics de l'équipe `gaby` et les
extraits Geofabrik, nomme juste 8 des 12 arrivées en station (9 avec 100 m de tolérance autour du contour),
sans faux nom, mais seulement en exigeant un dernier kilomètre goudronné et 150 m de dénivelé, deux conditions
réglées sur les montées qu'elles jugent. Sans elles, deux noms faux (le Pic du Midi dans « Grand Tourmalet »,
le Plomb du Cantal dans « Le Lioran »). Huit ou neuf noms ne paient pas un changement de format du `.ordn`,
une version d'API du moteur, une reconstruction de la planète et un rattrapage des traces.

**À rouvrir si** le moteur change de format `.ordn` pour une autre raison (le coût principal disparaît alors),
ou si une liste de référence d'arrivées en station (piste Wikidata de ledger `API-282`) permet de régler la
règle sur un autre jeu que celui qui la juge.
