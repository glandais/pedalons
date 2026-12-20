---
id: AUD-30
title: "Aucune limite **CPU** dans les compose (la mémoire est bornée : `AUD-7`). À poser une fois les charges…"
status: open
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-20
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-30` | Docker | I14 | Mineur | Aucune limite **CPU** dans les compose (la mémoire est bornée : `AUD-7`). À poser une fois les charges mesurées : une limite trop basse sur le backend rallonge le démarrage (Flyway, Magika) au-delà du `start_period`, et le JVM dimensionne ses threads de GC sur elle |

Relu le 2026-12-20 : aucune limite CPU dans `docker-compose.yml` (seulement des plafonds mémoire) ; en production, `docker service inspect` montre `Resources.Limits` avec `MemoryBytes` seul sur `pedalons-prod_backend` (8 Gio) et `pedalons-prod_traefik` (256 Mio), aucun `NanoCPUs`. Inchangé.
