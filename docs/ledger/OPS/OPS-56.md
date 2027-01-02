---
id: OPS-56
title: "Mémoire du backend de production ramenée à 3 Gio, vérifiée sur une semaine"
status: done
done: 2027-01-02
e2e: none
recette: prod:done
---

## Livré

`OPS-56` **Le backend de production tourne avec `BACKEND_MEMORY=3G`, sans `JAVA_MAX_MEM_RATIO` dans son `.env`** (appliqué le
2026-12-26 avec le commit `109bdba5`, vérifié le 2027-01-02) : 1,8 GiB de heap, dont 1,2 GiB d'old gen, et 1,2 GiB pour le reste. Il
en avait 8 depuis le générateur Java, parti depuis dans osm-route-details.

- **Vérifié du 26 décembre 2026 au 2 janvier 2027** (Prometheus, lecture seule) : working set 1,26 GiB en moyenne et 1,77 GiB au plus
  (59 % de la limite) ; heap vivant après un GC complet 382 MiB au plus, 31 % de l'old gen ; ni `ContainerNearMemoryLimit` ni
  `BackendHeapFull` pour le backend ; aucun OOM, aucun redémarrage hors déploiement ; GC 0,06 % du temps, pause la plus longue 0,52 s.
- **À ne pas défaire** : `MALLOC_ARENA_MAX=2` dans l'image (`application.properties`, commit `f7b21e5c`). Sans lui, un gros import GPX
  laissait 87 arènes glibc et environ 245 MiB que ni le heap ni NMT ne comptent, contre 75 MiB avec (mesuré le 2026-11-01).
- **Pourquoi pas 2 GiB**, d'abord envisagés : les pics passagers d'un gros import restent mal connus, et l'hôte n'a pas besoin de ce
  GiB de plus (limites cumulées d'environ 26 GiB sur 31,25).
- **Observé sans être expliqué** : 60 GC complets le 31 décembre et 36 le 1er janvier, contre 2 à 23 les autres jours, sans effet visible.
- Le dump du 14 novembre n'est plus sur le serveur. Pas de test : ce sont des réglages de l'hôte, suivis par les deux alertes.
