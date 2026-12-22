---
id: MCP-11
title: "Servir une icône sur l'hôte MCP"
status: open
size: "XS"
kind: recette
priority: P3
e2e: none
verified: 2026-12-22
recette: prod:todo
---

## Reste à faire

`MCP-11` **Servir une icône sur l'hôte MCP** — après le prochain déploiement, voir l'icône du connecteur dans ChatGPT et dans Claude.
`/` répond toujours 404 : si ChatGPT n'affiche rien, c'est la piste suivante.

Constaté le 2026-12-22 : `/favicon.ico` et `/favicon.png` répondent 200 en production et sur staging. L'icône dans ChatGPT et dans Claude
reste à voir.

## Livré

**L'icône du site sur l'hôte MCP** (2026-12-21) — `/favicon.ico` et `/favicon.png` répondaient 404, le connecteur s'affichait sans
icône. Ils rendent celles du site, sans jeton, et le serveur se déclare avec la même (`serverInfo.icons`, en `data:`, donc aussi en
local). Les fichiers sont inscrits dans `mcp/src/icons.ts` : l'image se construit depuis `mcp/` seul. Test : `http.test.ts`, qui les
compare aux originaux de `frontend/public/`.
