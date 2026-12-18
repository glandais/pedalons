---
id: OPS-88
title: "Un déploiement ne redémarre plus traefik à l'improviste"
status: done
done: 2026-12-18
size: "S"
e2e: none
recette: prod:done
---

## Livré

`OPS-88` **Un déploiement ne redémarre plus traefik à l'improviste** (2026-12-18) — `docker-compose.yml`
déclarait `image: traefik:v3.8`, un tag flottant que `docker stack deploy` résout à chaque déploiement.
Le 2026-12-18, traefik v3.8.3 publiée la veille sous ce tag, le déploiement de staging de `21e6c850e`
a remplacé traefik sans que le fichier change ; traefik garde le stop-first par défaut, et Caddy a
répondu `502` à tout le site, `/api` comme le frontend, de 16:15:16 à 16:15:25 UTC (sonde toutes les
200 ms : 56 requêtes en 502 sur 460, aucune en 503 ; le roulement du backend et du frontend, `OPS-86`,
n'en a causé aucune).

traefik est désormais épinglé par version et condensat, `traefik:v3.8.3@sha256:1701c98c…`, comme
goatcounter. postgres l'est aussi, `imresamu/postgis:18-3.6-alpine@sha256:fbf9df37…`, le condensat que
staging et prod faisaient déjà tourner (donc sans redémarrage) : ce tag bouge à chaque correctif de
PostGIS ou de Postgres, et un postgres stop-first arrêté pendant un déploiement ordinaire coupe la base.
**Décision à ne pas défaire** : pas de tag flottant sur un service stop-first de la pile ; une montée
de version est un commit, déployé à une heure creuse (traefik : le site coupé ~8 s ; postgres : la
base, le temps de son redémarrage).

Le premier déploiement de l'épinglage relance traefik encore une fois, même à condensat égal : Swarm
compare la référence écrite (`traefik:v3.8` devenu `traefik:v3.8.3`), pas l'image. Staging l'a fait à
16:22:44 UTC, puis un redéploiement sans changement n'a relancé ni traefik ni postgres (112 requêtes,
toutes en 200). La production, déployée à 16:24 UTC (`1e50f040f`), est passée de v3.8.2 à v3.8.3 avec
la coupure attendue, 16:24:13 → 16:24:20 ; postgres n'a pas redémarré, sa référence étant inchangée.
