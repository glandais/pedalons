---
id: OPS-46
title: "(Optionnel) Alerte sur la taille du cache de tuiles du backend"
status: open
group: "Mémoire, disque et temps de réponse des services"
kind: externe
priority: P3
e2e: none
recette: none
verified: 2026-12-20
---

## Reste à faire

`OPS-46` **(Optionnel) Alerte sur la taille du cache de tuiles du backend** — le
cache d'élévation IGN (`~/prod/data/cache/ign-lidar-hd-mnt/` et `ign-lidar-hd-mns/`) pesait
6,8 Go le 16 octobre 2026, trois semaines après `API-104`, et n'a ni plafond ni éviction ; la
veille manuelle d'`OPS-31` n'a rien trouvé d'alarmant (disque à 15 %), mais personne ne
regardera la prochaine fois. Une alerte Prometheus sur la taille du répertoire (ou un plafond
dans le code du cache) remplacerait cette veille. Depuis la phase E d'`API-150`, le backend
ne lit ni n'écrit plus ce cache. Celui d'osm-route-details n'a pas de plafond non plus (`ORD_CACHE__DISK_MAX_GB_IGN` n'est
lu par rien, 27 Go le 8 décembre 2026) : c'est assumé par `OPS-58`, `DiskAlmostFull` prévient. Une
fois la prod passée et les répertoires supprimés (`docs/OPERATIONS.md`), cette entrée va dans
« Délibérément dehors ». **Constaté le 28 novembre 2026** : la prod est passée, mais les
répertoires sont toujours là — `ign-lidar-hd-mnt` et `ign-lidar-hd-mns` à 8,8 Go chacun,
`mapterhorn` à 301 Mo dans `~/prod/data/cache`, les mêmes dans `~/staging/data/cache`. **Reste** :
les supprimer à la main (commande de « The DEM tiles left on disk », `docs/OPERATIONS.md`), puis
passer l'entrée à `out`. Taille : XS à S.

Relu le 2026-12-20 : rien n'a changé. En production, `~/prod/data/cache` pèse encore `ign-lidar-hd-mnt` 8,8 Go,
`ign-lidar-hd-mns` 8,8 Go et `mapterhorn` 301 Mo (plus deux répertoires de 30 Mo, `637ca091` et `b675d2ae`) ; en
staging, 489 Mo, 489 Mo et 566 Mo. Le disque de l'hôte est à 62 % (337 Go libres) : aucune urgence. Le reste est la
suppression à la main, puis le passage de l'entrée à `out`.
