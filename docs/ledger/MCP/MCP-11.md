---
id: MCP-11
title: "Servir une icône sur l'hôte MCP"
status: open
size: "XS"
kind: code
priority: P3
verified: 2026-12-21
e2e: none
---

## Reste à faire

`MCP-11` **Servir une icône sur l'hôte MCP** — ChatGPT demande `/`, `/favicon.ico` et `/favicon.png`, et reçoit un 404
(`mcp/src/http/app.ts:180`, constaté par `MCP-2`) : le connecteur s'affiche sans icône.

Relevé le 2026-12-21 en relisant tout le ledger contre le code.
