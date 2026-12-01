---
id: OPS-72
title: "Service static-map (versatiles) à la place de tileserver-gl pour les vignettes"
status: open
size: "M"
kind: code
priority: P2
e2e: none
verified: 2026-12-01
---

## Reste à faire

`OPS-72` **Service static-map (versatiles) à la place de tileserver-gl pour les vignettes** — les vignettes sont dessinées par tileserver-gl (pile partagée, ≈ 1,8 Go résidents, bloqué cinq fois
au banc du 1er décembre 2026 : « renderer is hung », 503 après 30 s) puis assemblées par vcyclist
`TileMapProducer` (`MapThumbnailRenderer`). Le remplacer par **static-map**, un service Node par
environnement qui rend le même style `cycling-road(-dark)` avec `@versatiles/png-renderer`, trois
fois plus vite et avec cinq fois moins de mémoire : plan [`2026-12-01-vignettes-versatiles.md`](../../plans/2026-12-01-vignettes-versatiles.md), §3 et §4, lots 0 et 1.

- Lot 0, fait le 1er décembre 2026 (banc `tools/static-map-eval/`, plan §2) : une tuile vide répond
  `200`, le tireté se dessine, mais un renderer gardé retient de la mémoire sans plafond (RSS de
  490 à 790 Mo sur 1 500 rendus). Le service le recrée tous les 250 rendus (plan §4.5).
- Lot 1, codé le 1er décembre 2026 : module `static-map/` (contrat dans `static-map/CLAUDE.md`), image
  `pedalons-static-map` construite par `build.sh` et déployée par `deploy.sh` avec backend et frontend,
  palette générée par `generate-map-colors`, job CI. 41 tests vitest verts, image construite, rendus
  réels vérifiés (clair et sombre, `track` et `multiTrack`, 422, `/health`). Reste : le déploiement
  avec `API-238` (lot 3), la mémoire à remesurer en production avec le cache de tuiles de 64 Mio, et
  le retour arrière `deploy.sh --rev` vers un commit sans image static-map, jamais exercé sur un
  vrai swarm.
- À ne pas oublier : versatiles rend sans erreur malgré une tuile, un sprite ou des glyphes
  manquants. Le service doit répondre `502` dans ces cas, pour garder la règle « une vignette est
  une carte entière ou rien » (plan §4.3).
