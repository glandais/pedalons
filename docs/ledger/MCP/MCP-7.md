---
id: MCP-7
title: "Lectures manquantes du MCP : voyage (commentaires, participants, météo), commentaires d'une publication, étiquettes, notifications, usages d'un parcours"
status: open
size: "S"
group: "Serveur MCP (plan du 2026-12-20)"
kind: code
priority: P2
verified: 2026-12-20
---

## Reste à faire

`MCP-7` Le MCP écrit un commentaire sur un voyage ou une publication mais ne sait pas les lire, et ne donne ni les participants ni la météo d'un voyage. Les filtres et champs `tags` / `tagIds` attendent des identifiants qu'aucun outil ne liste. Rien sur les notifications, ni sur les sorties qui utilisent un parcours.

À ajouter dans `mcp/tools.yaml`, toutes au scope `read` : `listTripComments`, `listPostComments`, `getTripParticipants`, `getTripWeather`, `listTeamTags`, `listMyNotifications`, `getRouteUsages`. Après `MCP-6`, pour partir de réponses allégées.
