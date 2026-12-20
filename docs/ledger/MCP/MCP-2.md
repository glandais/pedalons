---
id: MCP-2
title: "Entrée HTTP sans état : métadonnées de ressource, 401 et montée de scope"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: code
priority: P2
verified: 2026-12-20
---

## Reste à faire

`MCP-2` **Entrée HTTP sans état : métadonnées de ressource, 401 et montée de scope** — lot 3 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), §3 et §4. À faire : `pedalons-mcp serve` en Streamable HTTP sans état (spécification `2026-07-28`, compatibilité `2025-11-25`), `/.well-known/oauth-protected-resource`, vérification du jeton (JWKS, `iss`, `typ`, `aud`), `401` et `403 insufficient_scope` avec leurs en-têtes `WWW-Authenticate`. Dépend d'`API-305` et d'`API-306`.
