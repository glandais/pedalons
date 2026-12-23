---
id: OPS-98
title: "Déployer osm-route-details avec le recalage de trace (API 1.19), staging puis production"
status: done
done: 2026-12-23
size: "S"
recette: prod:done
---

## Livré

`OPS-98` **Déployer osm-route-details avec le recalage de trace** ([plan](../../plans/archive/2026-12-21-inverser-recalage.md)) — le moteur
`1.20.0` est en service depuis le 2026-12-21 sur la pile partagée, donc pour staging et production (bascule d'environ 16 s) :
`router.match` annoncé, recalage de 5 km en 0,2 s, itinéraire et génération inchangés, aucun avertissement au journal. Mesuré avant
en local sur le graphe planète : 0,3 s pour 54 km, 0,5 s à Tokyo, moins de 10 Mo de mémoire anonyme en plus.

Le backend et le site qui s'en servent (`API-317`, `WEB-350`) sont en production, constaté le 2026-12-23 (contrat 22.7.0, `385e92f`) ;
le propriétaire y a vu « Tracé recalé sur le réseau » après une inversion.

Retour arrière du moteur : remettre `1.19.0`, l'option `MATCH` disparaît et le geste retombe sur la géométrie.
