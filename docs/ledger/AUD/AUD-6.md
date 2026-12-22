---
id: AUD-6
title: "`forwardedHeaders.insecure=true` sur Traefik (atténué par les règles `DOCKER-USER` qui ne laissent que Caddy…"
status: open
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-22
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-6` | Docker | I10 | Important | `forwardedHeaders.insecure=true` sur Traefik (atténué par les règles `DOCKER-USER` qui ne laissent que Caddy le joindre : sous Swarm il écoute sur toutes les interfaces, voir [`OPERATIONS.md`](../../OPERATIONS.md#only-caddy-may-reach-traefik)) — voir V3, `SEC-16` |

Relu le 2026-12-20 : `docker-compose.yml` ligne 45 garde `--entrypoints.web.forwardedHeaders.insecure=true`, et le service `pedalons-prod_traefik` (traefik v3.8.3) tourne avec cet argument en production. Les règles `DOCKER-USER` n'ont pas pu être relues (pas de `sudo` sur le serveur). Inchangé.
