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

`OPS-98` **Déployer osm-route-details avec le recalage de trace** ([plan](../../plans/2026-12-21-inverser-recalage.md)) — tant que la
production sert `1.19.0`, `POST /api/router/match` (`API-317`) répond `ROUTING_UNAVAILABLE` et l'inversion du planificateur
(`WEB-350`) retombe sur la géométrie retournée. À faire : staging, mesure du temps et de la mémoire sur le graphe planète,
puis production **avec l'accord du propriétaire**, avant de livrer `WEB-350`.
