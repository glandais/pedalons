---
id: OPS-98
title: "Déployer osm-route-details avec le recalage de trace (API 1.19), staging puis production"
status: open
size: "S"
kind: externe
priority: P3
verified: 2026-12-21
---

## Reste à faire

`OPS-98` **Déployer osm-route-details avec le recalage de trace** ([plan](../../plans/2026-12-21-inverser-recalage.md)) — tant qu'un
environnement n'a pas de moteur `1.20.0`, `POST /api/router/match` (`API-317`) répond `ROUTING_UNAVAILABLE` et l'inversion du planificateur
(`WEB-350`) retombe sur la géométrie retournée. La version `1.20.0` est étiquetée
et `docker-compose.shared.yml` la nomme ; la mesure sur le graphe planète est faite en local (0,3 s pour 54 km, 0,5 s à Tokyo, moins
de 10 Mo de mémoire anonyme en plus).

**Fait le 2026-12-21** : le moteur `1.20.0` est en service sur la pile partagée, donc pour staging et production (bascule d'environ
16 s) ; `router.match` annoncé, recalage de 5 km en 0,2 s, itinéraire et génération inchangés, aucun avertissement au journal.
Staging sert le backend et le site en 22.2.0 (`22422d62c`).

**Reste** : la recette de `WEB-350` sur staging, puis le backend et le site en production, avec l'accord du propriétaire.
Retour arrière du moteur : remettre `1.19.0`, l'option `MATCH` disparaît et le geste retombe sur la géométrie.
