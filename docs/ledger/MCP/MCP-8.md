---
id: MCP-8
title: "Gestes d'organisation manquants du MCP : statut d'un voyage ou d'une publication, recherche d'adresse, création d'un lieu"
status: open
size: "S"
group: "Serveur MCP (plan du 2026-12-20)"
kind: code
priority: P2
verified: 2026-12-20
---

## Reste à faire

`MCP-8` Publier un voyage ou une publication oblige à renvoyer tout le contenu par `update_trip` ou `update_post`, alors que `set_ride_status` existe pour une sortie. Générer un parcours depuis une adresse oblige l'assistant à deviner les coordonnées, et un lieu de rendez-vous absent de l'équipe ne peut pas être créé.

À ajouter dans `mcp/tools.yaml`, au scope `content` : `changeTripStatus`, `changePostStatus` (`destructive: true`, comme `set_ride_status`), `searchPlaces`, `createPlace`. Après `MCP-6`.
