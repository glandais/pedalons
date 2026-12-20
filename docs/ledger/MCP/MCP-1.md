---
id: MCP-1
title: "Paquet mcp/ : génération depuis le contrat, liste blanche tools.yaml, outils de lecture en stdio"
status: open
size: "L"
group: "Serveur MCP (plan du 2026-12-20)"
kind: code
priority: P2
verified: 2026-12-20
---

## Reste à faire

`MCP-1` **Paquet mcp/ : génération depuis le contrat, liste blanche tools.yaml, outils de lecture en stdio** — lot 2 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), §1, §2 et §4. Rien n'existe : pas de dossier `mcp/`. À faire : le paquet, `orval` vers `mcp/src/generated/`, `mcp/tools.yaml` et `scripts/generate-mcp-tools.mjs` (refus des opérations `never` et `none`), l'entrée stdio avec la connexion OAuth locale (PKCE, boucle locale, trousseau), les outils du scope `read`, Vitest, le module dans `format.sh`, `regenerate.sh` et la CI (table périmée = échec).
