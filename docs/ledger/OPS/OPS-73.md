---
id: OPS-73
title: "Retirer tileserver-gl de la pile partagée après la bascule des vignettes"
status: done
size: "XS"
e2e: none
done: 2026-12-01
---

## Livré

`OPS-73` **Retirer tileserver-gl de la pile partagée après la bascule des vignettes** — une fois
`API-238` en production, plus aucun backend n'appelait tileserver-gl, qui occupait encore 530 Mo à
1,8 Go dans la pile partagée. Retiré le 1er décembre 2026 (plan
[`2026-12-01-vignettes-versatiles.md`](../../plans/archive/2026-12-01-vignettes-versatiles.md), lot 4) :

- le service `tileserver` est sorti de `docker-compose.shared.yml` (`deploy.sh --shared` le retire
  avec `--prune`) et de `docker-compose.local.yml` (son `extends`, le port 18080) ; `data/tileserver/`
  (la copie du style) et `TILESERVER_URL` des `.env` d'exemple sont supprimés. La seule copie du
  style des vignettes est désormais `static-map/styles/` ;
- la pile e2e n'emprunte plus rien à celle du poste : son réseau `shared` est le sien
  (`E2E_SHARED_NETWORK=tribly-e2e-shared`, créé par `scripts/e2e.sh`) ;
- `OPERATIONS.md` « Thumbnail basemaps (static-map) » réécrit : changer de fond, c'est remplacer
  `static-map/styles/`, monter `MapThumbnailRenderer.VERSION` avec sa migration, déployer ; plus de
  pile partagée à redémarrer, plus de cache de tuiles à purger.
- Le réseau `pedalons-shared` reste : osm-route-details y est, et les backends s'y joignent.
