---
id: MCP-3
title: "Outils d'écriture (participate, content)"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: code
priority: P2
verified: 2026-12-20
---

## Livré

`MCP-3` **Outils d'écriture (participate, content)** — lot 4 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), §2. 21 outils de plus dans `mcp/tools.yaml` (39 au total), générés comme ceux de `MCP-1` (`src/generated/tools.ts`, schémas zod d'orval) ; le corps de l'opération est mis à plat dans l'entrée du modèle, à côté des paramètres de chemin.

- **`participate` (8)** : `join_ride_group`, `leave_ride_group`, `switch_ride_group`, `join_trip`, `leave_trip`, `comment_on_ride`, `comment_on_trip`, `comment_on_post`.
- **`content` (13)** : `list_ride_templates`, `get_ride_template`, `list_team_places` (lectures du scope `content`), `create_ride`, `update_ride`, `set_ride_status`, `create_rides_from_template`, `create_trip`, `update_trip`, `create_post`, `update_post`, `generate_routes`, `retouch_route`.
- **Annotations** : `destructiveHint` vaut `true` pour ce qui remplace ou prévient (`update_ride`, `update_trip`, `update_post`, `set_ride_status`), `false` pour le reste, déclaré à la main dans `tools.yaml` (le script refuse une écriture sans `destructive`, MCP le prend à `true` par défaut) ; `idempotentHint` pour les PUT, PATCH, les départs et changements de groupe, et pour le générateur (même graine, mêmes propositions). Les descriptions disent de créer en `DRAFT`, de ne publier, annuler et commenter que sur demande explicite, de relire avec `get_ride` ou `get_trip` et de renvoyer `expectedVersion`.
- **Générateur et retouche** : outils de **proposition** seulement, 60 s de délai ; les polylignes et `bounds` sont déjà retirés par le `drop` par défaut.
- Rien du scope `team_admin`, aucun `DELETE`, aucun `change*Slug`, aucun envoi chez un tiers.

Tests Vitest, sans Docker : `write.test.ts` (21 outils d'écriture, annotations, corps mis à plat sans les paramètres de chemin, `RIDE_VERSION_CONFLICT` rendu avec son indice, jonction à un groupe et départ en 204, polyligne du générateur absente du résultat, 403 `insufficient_scope` à l'octet près sur un outil réel, outils cachés en stdio selon le scope accordé), `generateTools.test.ts`, `binary.test.ts` (le binaire construit liste 39 outils en HTTP, 18 en stdio après une connexion `read`).

Décisions à ne pas défaire : `destructive` obligatoire sur toute écriture ; création en brouillon par défaut dit dans les descriptions ; les outils du générateur ne renvoient jamais de géométrie.

## Reste à faire

**Créer et modifier un parcours est impossible en l'état**, ce que le plan supposait faisable : `createRoute` et `updateRoute` sont en multipart, `createRouteFromPreview` demande une prévisualisation, et les polylignes du générateur (précision 6) sont inutilisables par un modèle. À faire côté API d'abord : une opération JSON qui enregistre une proposition du générateur ou d'une retouche comme parcours (la requête, la graine et le rang du candidat suffisent, l'API étant déterministe à graine égale), puis son outil dans `tools.yaml` ; les skills de `MCP-4` renvoient au site d'ici là.
