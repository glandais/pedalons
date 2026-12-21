---
id: MCP-3
title: "Outils d'écriture (participate, content)"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: recette
recette: prod:todo
priority: P2
verified: 2026-12-20
---

## Livré

`MCP-3` **Outils d'écriture (participate, content)** — lot 4 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), §2. 23 outils de plus dans `mcp/tools.yaml` (41 au total), générés comme ceux de `MCP-1` (`src/generated/tools.ts`, schémas zod d'orval) ; le corps de l'opération est mis à plat dans l'entrée du modèle, à côté des paramètres de chemin.

- **`participate` (8)** : `join_ride_group`, `leave_ride_group`, `switch_ride_group`, `join_trip`, `leave_trip`, `comment_on_ride`, `comment_on_trip`, `comment_on_post`.
- **`content` (15)** : `list_ride_templates`, `get_ride_template`, `list_team_places` (lectures du scope `content`), `create_ride`, `update_ride`, `set_ride_status`, `create_rides_from_template`, `create_trip`, `update_trip`, `create_post`, `update_post`, `generate_routes`, `retouch_route`, `save_generated_route`, `save_retouched_route` (`API-308`).
- **Annotations** : `destructiveHint` vaut `true` pour ce qui remplace ou prévient (`update_ride`, `update_trip`, `update_post`, `set_ride_status`), `false` pour le reste, déclaré à la main dans `tools.yaml` (le script refuse une écriture sans `destructive`, MCP le prend à `true` par défaut) ; `idempotentHint` pour les PUT, PATCH, les départs et changements de groupe, et pour le générateur (il n'écrit rien ; « même graine, mêmes propositions » ne tient qu'en partie : la surcouche d'équipe est redéposée chaque nuit, et en GRAVEL ou MTB avec une part de non revêtu le résultat dépend de la charge du moteur). Les descriptions disent de créer en `DRAFT`, de ne publier, annuler et commenter que sur demande explicite, de relire avec `get_ride` ou `get_trip` et de renvoyer `expectedVersion`.
- **Générateur et retouche** : outils de **proposition** (60 s de délai), les polylignes et `bounds` sont retirés par le `drop` par défaut, l'empreinte (`fingerprint`) reste. Pour garder une proposition : `save_generated_route` ou `save_retouched_route` (90 s, rejeu par le serveur, un enregistrement du planificateur compté, retouche en variante, original intact), voir `API-308`.
- Rien du scope `team_admin`, aucun `DELETE`, aucun `change*Slug`, aucun envoi chez un tiers.

Tests Vitest, sans Docker : `write.test.ts` (23 outils d'écriture, save_* non destructifs et non idempotents, corps `generation` intact avec l'empreinte, `ROUTE_PROPOSAL_CHANGED` et `PLANNER_QUOTA_REACHED` avec leur indice, annotations, corps mis à plat sans les paramètres de chemin, `RIDE_VERSION_CONFLICT` rendu avec son indice, jonction à un groupe et départ en 204, polyligne du générateur absente du résultat, 403 `insufficient_scope` à l'octet près sur un outil réel, outils cachés en stdio selon le scope accordé), `generateTools.test.ts`, `binary.test.ts` (le binaire construit liste 41 outils en HTTP, 18 en stdio après une connexion `read`).
- **Relecture du lot** : `media.assets` n'est plus élagué des lectures (`defaults.drop` de `tools.yaml`), parce que `MediaDto.assets` est requis à l'écriture et que `AssetService.updateAssets` supprime ce que la requête ne cite pas ; sans cela, lire puis mettre à jour une sortie, un voyage ou une publication effaçait son logo, ses images et ses pièces jointes. Test `write.test.ts` : aller-retour `get_*` puis `update_*` pour les trois, les assets envoyés sont ceux lus. En stdio, `createServer` reçoit `onScopeChange` (branché sur `TokenManager.onScopeChange`) : une connexion acceptée pendant que le serveur tourne (`--scope content` à la volée, `login --scope participate`) enregistre les outils que le nouveau scope couvre et le client est prévenu (`notifications/tools/list_changed`) ; test `server.test.ts`.

Décisions à ne pas défaire : ne jamais élaguer `media.assets` des lectures tant que l'écriture le réclame en entier (depuis `MCP-6`, le serveur le reporte lui-même et les lectures ne le portent plus) ; `destructive` obligatoire sur toute écriture ; création en brouillon par défaut dit dans les descriptions ; les outils du générateur ne renvoient jamais de géométrie.

## Reste à faire

Créer un parcours depuis une proposition du générateur ou d'une retouche est livré (`API-308`, contrat `21.24.0`). Modifier la trace d'un parcours existant depuis le MCP reste impossible, écarté exprès : `API-310`.
- **Relecture des descriptions** (2026-12-20) : `leave_ride_group` et `leave_trip` échouent en `NOT_REGISTERED` (donc plus `idempotent`), `get_my_profile` ne porte pas de nom, les statuts météo sont ceux de `WeatherStatus`, `join_*` dit ses refus. Les descriptions de `mcp/tools.yaml` se relisent contre le backend à chaque ajout d'outil.

Recette du 2026-12-20 sur la pile `tribly-e2e`, en stdio avec le scope `content` : commentaire, inscription et désinscription à un groupe, création puis modification d'une publication, création d'une sortie en brouillon avec un groupe et son parcours. Deux défauts corrigés : les lectures rendent des instants UTC alors que les écritures lisent une heure locale de l'équipe, et l'API répondait un 400 sans corps à un instant renvoyé tel quel ; `buildBody` refuse maintenant avant l'appel un `dateTime`, `endDateTime`, `publishAt` ou `dateTimes` qui porte `Z` ou un décalage, en disant de convertir (`invoke.test.ts`). Un 5xx qui porte un code (`GENERATOR_UNAVAILABLE`) le nomme au lieu de « Pedalons is unreachable », et un 400 sans code dit de revoir la forme des arguments. Non exercés : `generate_routes`, `retouch_route`, `save_generated_route` et `save_retouched_route` (la pile e2e n'a pas de moteur : 503) ; à voir en production.

Staging, 2026-12-20, depuis ChatGPT : `generate_routes` (92 km, route, 3 propositions, 6,7 s), `save_generated_route` (rejeu en 1,0 s, empreinte retrouvée) puis `create_ride`, premier passage contre un vrai moteur. Reste `retouch_route` et `save_retouched_route`, jamais appelés contre un vrai moteur.

Staging, 2026-12-20, 14 h 48 à 15 h 03 UTC, ChatGPT puis Claude : `retouch_route` et `save_retouched_route` ont tourné contre le vrai moteur (cinq variantes enregistrées, route et gravel, aucune empreinte perdue au rejeu), avec `update_ride`, `set_ride_status`, `create_post`, `update_post` et les deux outils météo, sans refus de l'API. Constat : chaque essai enregistre un parcours et aucun outil n'en supprime (choix de la V1) ; retoucher après avoir enregistré a laissé cinq parcours rattachés à aucun groupe. Consignes corrigées le même jour (`tools.yaml`, skills `trouver-un-parcours` et `organiser-une-sortie`) : fixer l'arrivée avant de générer et la donner par `end`, n'enregistrer que le choix final, nommer un parcours devenu inutile, ne publier que sur demande explicite, et pour la météo d'un brouillon appeler `get_departure_weather`.

