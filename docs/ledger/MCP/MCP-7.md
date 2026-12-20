---
id: MCP-7
title: "Lectures manquantes du MCP : voyage (commentaires, participants, météo), commentaires d'une publication, étiquettes, notifications, usages d'un parcours"
status: done
size: "S"
group: "Serveur MCP (plan du 2026-12-20)"
done: 2026-12-20
---

## Livré

`MCP-7` Sept outils de lecture de plus (`mcp/tools.yaml`, scope `read`), sans changement de contrat : `list_trip_comments`, `list_post_comments`, `get_trip_participants`, `get_trip_weather` (chaque étape a son propre état), `list_team_tags` (les identifiants qu'attendent `tags` et `tagIds`), `get_route_usages`, `list_my_notifications` (lire ici ne marque rien comme lu). Les deux derniers portent un `webUrl` : `links` accepte `slug` et `team` quand les slugs ne sont pas dans `slug` et `team.slug`. Les descriptions des participants disent maintenant le refus fait à qui n'est pas membre. Skills `ma-semaine`, `preparer-un-voyage` et `trouver-un-parcours` à jour.

Tests : `links.test.ts`, `generateTools.test.ts`. Recette du 2026-12-20 contre le backend de staging, équipe privée `recette-app` : les sept répondent (aucune étiquette dans les équipes essayées).

**En production le 2026-12-20** (commit `b6c0e43a7`), paquet npm `0.1.3` publié par le tag `mcp.0.1.3`.
