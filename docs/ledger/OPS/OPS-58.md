---
id: OPS-58
title: "osm-route-details dans la pile partagée : à régler"
status: open
group: "Mémoire, disque et temps de réponse des services"
kind: code
priority: P1
e2e: none
recette: prod:todo
verified: 2026-12-07
---

## Reste à faire

`OPS-58` **osm-route-details dans la pile partagée : à régler** — en service depuis le
7 novembre 2026 en staging et en prod (osm-surface retiré, `OPS-59`). Faits depuis : limite
mémoire à 2 Go (`docker-compose.shared.yml`), portée à 3 Go le 17 novembre pour le graphe de
France (`OPS-61`), service dans les cibles Prometheus (`:9090`),
image `1.9.0` avec le graphe du générateur (`OPS-60`). La saturation mesurée le 10 novembre
2026 (977 Mo sur 1 Go, ~475 Mo de swap, requêtes de 20 à 45 s) venait du
`RouteDetailsBackfill`, retiré le même jour (`API-174`) ; au 16 novembre 2026 la prod est à
621 Mo après treize dépôts de surcouche et deux générations, pic à 662 Mo
(`docs/OPERATIONS.md`). Reste : l'extrait VersaTiles France en fichier local, le volume de
cache à dimensionner (IGN, Mapterhorn, VersaTiles), et suivre la mémoire quelques semaines
avant de dire la limite juste — si elle remonte sans charge, c'est une fuite à remonter dans
osm-route-details. **Relevé du 28 novembre 2026** : image `1.18.0` (graphe de la planète depuis
`1.14.0`, `OPS-66` ; retouche, `OPS-69`), **2,43 GiB sur 3 GiB** après quatre jours de service —
la marge n'est plus que de 0,6 GiB, à suivre avec le cache des poses d'`OPS-70`. Plan :
[2026-11-05-osm-route-details](../../plans/2026-11-05-osm-route-details.md) §11.

**Relevé du 29 novembre 2026** (lecture seule) : image `1.18.0`, en service depuis cinq jours, **2,40 GiB** de
working set ; sur sept jours le pic atteint **3 005 MiB sur 3 072** (`max_over_time` de
`container_memory_working_set_bytes`), et `ContainerNearMemoryLimit` a sonné pour ce service (et pour le
tileserver). La marge du 28 novembre a donc été consommée au moins une fois : un OOM du cgroup est proche.

**Relevé du 7 décembre 2026** (lecture seule) : image `1.18.0`, conteneur en service depuis 29 heures. Sur sept jours,
le working set atteint **3 051 MiB sur 3 072** et `ContainerNearMemoryLimit` a encore sonné, mais la mémoire anonyme
(`container_memory_rss`) ne dépasse pas **2 248 MiB** (770 MiB au moment du relevé) : une part du working set est le
graphe projeté en mémoire (`container_memory_mapped_file`, pic de 2 135 MiB), que le noyau peut reprendre. Le
conteneur en service n'a pas été tué par manque de mémoire. Le volume de cache pèse 26,8 Go, pour 512 Go libres sur le disque.
