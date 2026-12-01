---
id: OPS-73
title: "Retirer tileserver-gl de la pile partagée après la bascule des vignettes"
status: open
size: "XS"
kind: code
priority: P3
e2e: none
verified: 2026-12-01
---

## Reste à faire

`OPS-73` **Retirer tileserver-gl de la pile partagée après la bascule des vignettes** — une fois `API-238` en production sur tous les environnements, plus aucun backend n'appelle
tileserver-gl, qui reste dans `docker-compose.shared.yml` à occuper ≈ 1,8 Go. Le retirer de la pile
partagée, supprimer `data/tileserver/` et le `extends` de `docker-compose.local.yml`, réécrire la
section « Thumbnail basemaps » de `OPERATIONS.md` pour static-map : plan
[`2026-12-01-vignettes-versatiles.md`](../../plans/2026-12-01-vignettes-versatiles.md), lot 4.
