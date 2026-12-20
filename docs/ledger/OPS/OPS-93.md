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

Fait le 2026-12-20, sur l'hôte : les enregistrements `A` de `mcp.pedalons.fr` et de `mcp.staging.pedalons.fr` (créés par le propriétaire, vers l'adresse de l'hôte) ; deux blocs dans `/etc/caddy/Caddyfile` (sauvegarde `Caddyfile.bak-20261220-mcp`), chacun avec `import pedalons_access_log` vers son propre journal (`pedalons-mcp-access`, `pedalons-mcp-staging-access`, couverts par la rotation `*-access.log`), et `X-Robots-Tag: noindex, nofollow` sur staging. Les certificats sont émis. **Les deux noms répondent `503` exprès** tant que le service n'existe pas : pointer un nom vers traefik avant qu'un routeur ne le prenne servirait le site entier sous ce nom. Au déploiement du service, remplacer la ligne `respond` par `reverse_proxy 127.0.0.1:8089` (staging) ou `127.0.0.1:8090` (production), puis `caddy validate` et `systemctl reload caddy`. Le backend et les piles ne sont pas touchés : `PEDALONS_OAUTH_RESOURCES` et `PEDALONS_OAUTH_CLIENT_METADATA_ENABLED` restent éteints. L'identifiant de ressource sera `https://mcp.staging.pedalons.fr/mcp` et `https://mcp.pedalons.fr/mcp`. À contrôler avec le service : que `mcp` ne puisse pas être pris comme nom d'alias d'équipe.

