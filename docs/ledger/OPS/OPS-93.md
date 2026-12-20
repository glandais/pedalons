---
id: OPS-93
title: "Déployer le serveur MCP : DNS mcp.pedalons.fr, service dans la pile, réglage du backend"
status: open
size: "S"
group: "Serveur MCP (plan du 2026-12-20)"
kind: externe
priority: P3
verified: 2026-12-20
---

## Reste à faire

`OPS-93` **Déployer le serveur MCP : DNS mcp.pedalons.fr, service dans la pile, réglage du backend** — suite du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md). Opération hors du dépôt tant que le DNS n'existe pas : créer `mcp.pedalons.fr`, ajouter le service à `docker-compose.yml` (valide pour Swarm et pour `docker compose`, étiquettes Traefik sous `labels` et `deploy.labels`), poser le réglage des ressources connues du backend (`API-305`) sur staging puis en production, et décrire le tout dans `docs/OPERATIONS.md`.
