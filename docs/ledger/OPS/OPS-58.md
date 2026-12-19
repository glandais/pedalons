---
id: OPS-58
title: "osm-route-details dans la pile partagée : tuiles locales, mémoire et cache réglés"
status: done
group: "Mémoire, disque et temps de réponse des services"
e2e: none
recette: prod:done
done: 2026-12-08
---

## Livré

`OPS-58` **osm-route-details dans la pile partagée : tuiles locales, mémoire et cache réglés** — en service
depuis le 7 novembre 2026 en staging et en prod (osm-surface retiré, `OPS-59`), réglé le 8 décembre 2026.
Plan : [2026-11-05-osm-route-details](../../plans/archive/2026-11-05-osm-route-details.md) §11.

- **Tuiles de rues en local.** Un service `versatiles` de la pile partagée sert la planète VersaTiles
  (`osm-vector.20261027`, 67 Go, `VERSATILES_FILE` dans `~/shared/.env`) ; `deploy.sh --shared` refuse de
  partir sans le fichier. Le moteur ne sait pas lire le fichier lui-même (`versatiles_file` est refusé au
  démarrage en `1.18.0`), d'où un serveur à côté. Mêmes octets, ETags et statuts que `tiles.versatiles.org`
  sur les tuiles comparées, et mêmes réponses du moteur hors `meta` sur cinq traces. Le poste, la pile e2e et les vignettes
  (static-map) gardent le serveur public. **Ne pas réduire à un extrait de la France** : hors de son emprise le serveur répond 204,
  lu « pas de rue ici », et les parcours à l'étranger perdraient leur revêtement sans erreur.
- **Mémoire : 4 Go** (3 Go avant). Sur les douze jours d'une même tâche (24 novembre au 6 décembre), mémoire
  anonyme et swap plafonnent à 2,0 GiB en journée, avec des pics à 2,75 GiB pendant les dépôts de la nuit,
  dont jusqu'à 0,9 GiB en swap ; pas de fuite visible, aucun OOM. Le reste est le page cache du graphe, qui
  remplit n'importe quelle limite : 3 050 MiB de working set pour 293 MiB de mémoire anonyme après un
  redémarrage.
- **Alerte.** `ContainerNearMemoryLimit` et le tableau de bord lisent donc la mémoire anonyme plus le swap
  pour `osm-route-details` et `versatiles`, le working set pour les autres (cas ajouté à
  `services/monitoring/prometheus/tests/pedalons.test.yml`). Ne pas revenir au working set pour ces deux-là.
- **Volume de cache : sans plafond, et c'est assumé.** `ORD_CACHE__DISK_MAX_GB_IGN` est déclaré par le
  service mais rien ne le lit. 27 Go le 8 décembre, moins de 200 Mo par semaine hors import d'historique
  (6,3 Go le 2 décembre), 431 Go libres une fois la planète posée : `DiskAlmostFull` suffit.

Vu en prod le 8 décembre 2026 depuis le backend : Nantes, Gérone et Tokyo `complete` avec leur revêtement,
générateur actif. Mise à jour du fichier et retour au serveur public : `docs/OPERATIONS.md`, « The street tiles ».
