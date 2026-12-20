---
id: MCP-8
title: "Gestes d'organisation manquants du MCP : statut d'un voyage ou d'une publication, recherche d'adresse, création d'un lieu"
status: done
size: "S"
group: "Serveur MCP (plan du 2026-12-20)"
done: 2026-12-20
---

## Livré

`MCP-8` Cinq outils de plus (`mcp/tools.yaml`, scope `content`), sans changement de contrat : `set_trip_status` et `set_post_status` (`destructive`, à la demande explicite seulement, comme `set_ride_status`), `search_address` puis `locate_address`, `create_place`. Il en fallait cinq et non quatre : la recherche d'adresse rend le plus souvent des résultats sans position, que `resolvePlace` donne ensuite. Chaque position est facturée par Stadia Maps : la description dit de ne la demander que pour le résultat choisi. Skills `preparer-un-voyage`, `annoncer-une-sortie`, `organiser-une-sortie` et `trouver-un-parcours`, page d'aide et README à jour. 53 outils au total, 70 539 caractères de schémas et descriptions.

Tests : `write.test.ts`, `schema.test.ts` (plafond à 80 000). Recette du 2026-12-20 contre le backend de staging, équipe privée `recette-app` : voyage publié puis annulé, article publié puis remis en brouillon, « 12 rue Crébillon, Nantes » trouvée, située, enregistrée comme lieu, et trois parcours proposés depuis ce point.

**À ne pas défaire** : pas d'outil de suppression d'un lieu, comme pour le reste.

**En production le 2026-12-20** (commit `b6c0e43a7`), paquet npm `0.1.3` publié par le tag `mcp.0.1.3`.

Le générateur passe prettier deux fois (`scripts/generate-mcp-tools.mjs`) : une seule passe ne rendait pas la forme que `format.sh` laisse, et la CI refusait la table.
