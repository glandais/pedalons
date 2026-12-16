---
id: OPS-86
title: "Un rolling update ne laisse plus /api sans serveur"
status: open
size: "S"
kind: recette
priority: P1
e2e: none
recette: prod:todo
verified: 2026-12-16
---

## Livré

`OPS-86` **Un rolling update ne laisse plus /api sans serveur** (2026-12-16) — pendant un
déploiement, l'ancien backend (ou frontend) quittait traefik avant que le nouveau y entre, et
`/api` répondait `503 no available server` pendant quelques secondes. La cause : deux mécanismes
qui ne vont pas au même rythme. Le provider Swarm de traefik **interroge** l'API Swarm toutes les
5 s (`refreshSeconds`) puis attend 2 s (`providersThrottleDuration`) avant d'appliquer, alors que
le health check de traefik (`loadbalancer.healthcheck`, toutes les 3 s) retirait l'ancienne tâche
dès qu'elle se disait non prête, c'est-à-dire dès SIGTERM (`quarkus.shutdown.delay`, `/health`
de `server.js`). Entre ce retrait et le relevé qui ajoutait la nouvelle tâche, plus aucun
serveur.

Les labels `loadbalancer.healthcheck.*` du backend et du frontend sont retirés de
`docker-compose.yml`. **Décision à ne pas défaire** : avec une seule réplique, un health check
traefik ne peut que retirer l'unique serveur (c'était déjà la cause d'`OPS-25`). Swarm fait le
travail : une tâche n'est listée qu'une fois `running`, ce qui attend son `healthcheck` Docker,
et le relevé qui liste la nouvelle tâche est celui qui retire l'ancienne (`desired-state
shutdown`). L'ancienne sert encore 15 s après SIGTERM, plus que les 7 s d'un relevé au pire :
garder `quarkus.shutdown.delay` et le drain de `server.js` au-dessus de `refreshSeconds` + 2 s.
Le service goatcounter garde son health check (pas de rolling update, `stop-first`). Vérifié :
`docker compose config`. Pas de test automatisé.

Mesuré en staging le 2026-12-16 (déploiement de `4cec2fa3c266` par `scripts/deploy.sh`) : une
sonde sur le serveur, à travers Caddy, interrogeait `/api/version` et `/robots.txt` toutes les
250 ms environ. Sur la minute du roulement du backend et du frontend, 220 requêtes, toutes en 200,
la plus lente à 0,18 s.

## Reste à faire

Au prochain déploiement en production, interroger `/api/version` en boucle
(toutes les 200 ms) pendant `scripts/deploy.sh` : aucun 5xx attendu pendant le roulement du
backend comme du frontend.
