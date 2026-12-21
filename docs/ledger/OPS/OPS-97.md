---
id: OPS-97
title: "À vérifier sur l'hôte : masquage du journal de Caddy, suppressions jamais confirmées"
status: open
size: "S"
kind: externe
priority: P3
e2e: none
verified: 2026-12-21
recette: none
---

## Reste à faire

`OPS-97` **À vérifier sur l'hôte : masquage du journal de Caddy, suppressions jamais confirmées** — regarder d'abord, supprimer ensuite :

- **Journal d'erreurs de Caddy** (`OPS-79`) : relire quelques lignes de production (commande dans `OPERATIONS.md`) et vérifier
  qu'aucun jeton ni position n'y reste.
- **Suppressions à la main jamais notées comme faites** : `data/valhalla` et sa copie sur l'hôte de sauvegarde (`OPS-48`,
  `OPS-9`), volume `pedalons-shared_osm-surface-data` (`OPS-59`), graphes `pdl-2026-11-14` et `~/shared/.env.bak-pdl`
  (`OPS-61`), styles `colorful` et `eclipse` du cache tileserver (`OPS-52`), et sur les postes `tribly-e2e_postgres_data`
  (`OPS-53`).

Relevé le 2026-12-21 en relisant tout le ledger contre le code.
