---
id: OPS-74
title: "Le flux de changements SSE tient derrière Traefik en production"
status: open
size: "S"
group: "Événements de changement : plan du 2026-12-01"
kind: recette
priority: P2
recette: prod:todo
verified: 2026-12-01
---

## Reste à faire

`OPS-74` **Le flux de changements SSE tient derrière Traefik en production** — `GET /api/me/changes`
(`API-243`) est une réponse qui ne se termine pas. Avant d'y brancher le site (`WEB-248`) et l'app
(`MOB-210`), il faut constater en production les points suivants.
- **Délais du proxy** : les `respondingTimeouts` du point d'entrée de la pile Traefik partagée ne
  coupent pas la réponse, et rien ne met `text/event-stream` en tampon. Les commentaires `:ok` puis
  `:ping` toutes les 25 s doivent arriver au fil de l'eau
  (`curl -N -H "Authorization: Bearer …" https://www.pedalons.fr/api/me/changes`).
- **Limitation de débit** : le middleware `ratelimit-api` ne gêne pas une connexion longue.
- **Déploiement** : pendant un déploiement progressif, les flux de l'ancien backend se ferment dès le
  début de l'arrêt (`ShutdownDelayInitiatedEvent`), et le délai d'arrêt n'attend plus leur fin.
- **Écoute** : la connexion `LISTEN` dédiée (`ChangeListener`) passe par l'IP virtuelle de postgres
  sous Swarm. Une coupure se voit dans les journaux (« Change channel connection lost »), suivie
  d'une reconnexion et d'un `resync`.
