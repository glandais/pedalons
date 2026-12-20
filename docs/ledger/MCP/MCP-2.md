---
id: MCP-2
title: "Entrée HTTP sans état : métadonnées de ressource, 401 et montée de scope"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: recette
recette: browser:todo
priority: P2
verified: 2026-12-20
---

## Livré

`MCP-2` **Entrée HTTP sans état : métadonnées de ressource, 401 et montée de scope** — lot 3 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), §3 et §4. `pedalons-mcp serve` : Streamable HTTP sans état par `createMcpHandler` du SDK (`legacy: 'stateless'`), monté sur `node:http` par `toNodeHandler` de `@modelcontextprotocol/node` 2.1.3 (épinglé) ; une application `fetch` unique (`src/http/app.ts`) testable sans prise.

- **Routes** : `POST` sur le chemin de `PEDALONS_MCP_RESOURCE` (`/mcp`), `GET /.well-known/oauth-protected-resource` et sa variante suffixée (RFC 9728, `Cache-Control` 1 h, `authorization_servers` = l'instance), `GET /healthz` sans appel à l'API, `OPTIONS` (CORS : `*` ou liste, `Expose-Headers: WWW-Authenticate`, `Max-Age` 600), 405 sur les autres méthodes de `/mcp`, 404 ailleurs. **`/.well-known/oauth-authorization-server` n'est pas servi** sur l'hôte MCP.
- **Jeton** (`verifier.ts`, jose) : métadonnées de l'AS lues au démarrage et paresseusement si l'instance n'était pas prête (`issuer` à l'octet, `jwks_uri` sur l'origine de l'issuer) ; `createRemoteJWKSet` (relecture sur `kid` inconnu après 30 s, cache 10 min, délai 5 s, par le `fetch` de la configuration) ; `RS256`, `typ at+jwt`, `iss`, `aud` contenant la ressource à l'égalité de chaînes, `exp`, `sub`, `client_id`, `scope` requis. Un jeton du site, de l'app ou du stdio (`aud` = API seule) est refusé. Clés illisibles : 503 `Retry-After`, jamais un 401 (le jeton n'est pas jugé).
- **401** (`challenge.ts`) : sans en-tête, `Bearer resource_metadata="…", scope="openid profile read"` sans `error` ; jeton refusé, `error="invalid_token"` avec une description courte et générique. Toutes les requêtes `/mcp` exigent le jeton, `server/discover` compris.
- **403 `insufficient_scope`** : chaque outil, lecture comprise, porte `scopeChallenge` (`challengeFor`, `tools/scopes.ts`) ; il n'existe que si la requête porte un jeton vérifié (jamais en stdio) et que l'échelle fermée du jeton ne couvre pas l'outil ; il rend l'ensemble complet (`openid profile read participate`…) pour les clients qui ne font pas l'union. En HTTP `tools/list` montre **tous** les outils, sinon la montée de scope serait impossible. Le `requireScopes` du SDK n'est pas utilisé (il exigerait chaque scope cité).
- **Appel de l'API** : le jeton de la requête est rejoué tel quel (jamais de renouvellement) ; un 401 de l'API devient une erreur d'outil « accès révoqué », car la réponse HTTP est déjà engagée.
- **Corps** lu avec plafond par le paquet lui-même (`MCP_MAX_BODY_BYTES`, 1 Mio, 413) avant d'être donné au SDK. **Journal** : une ligne JSON par requête sur stdout (méthode, chemin, statut, durée, méthode MCP, outil, statut et code d'erreur de l'API, ère, `client_id`), jamais jeton, `sub`, argument ni corps.
- Configuration : `PEDALONS_URL` et `PEDALONS_MCP_RESOURCE` obligatoires (https, http pour localhost), `PORT`, `HOST`, `MCP_CORS_ORIGINS`, `MCP_MAX_BODY_BYTES`, `MCP_API_TIMEOUT_MS`, `PEDALONS_API_URL` optionnel (`Host` et `X-Forwarded-Host` restent ceux de l'instance) ; une valeur invalide arrête le démarrage. `SIGTERM` ferme le serveur puis le handler.

Tests Vitest, sans Docker : `http.test.ts` (les deux URL de métadonnées, 401 sans jeton à l'octet près et pour signature, `iss`, `typ`, `aud` sans la ressource, autre ressource, expiré, `client_id` absent, 503 clés illisibles, relecture du JWKS après rotation avec le temps simulé, 403 à l'octet près, outil de lecture avec un jeton sans `read`, échelle fermée, préflight, 413, `/healthz`, journal sans jeton ni `sub` ni argument, un client v2 en `auto` (2026-07-28) et un client `@modelcontextprotocol/sdk` 1.32.3 (2025-11-25, repli sans état), 401 de l'API, vraie prise `node:http`, configuration) et `binary.test.ts` (le binaire construit `serve` sur une vraie prise : 401, liste des 18 outils et un appel par un client v2, `SIGTERM` sort en 0).

Décisions à ne pas défaire : on écrit nous-mêmes la métadonnée de ressource et le 401 (les aides du SDK mettent toujours `invalid_token` et recopieraient les métadonnées de l'AS) ; jamais de `resource` côté stdio ; `aud` doit contenir la ressource à l'octet près ; jamais de journal du jeton ni des arguments. **Note de sécurité** : la spécification interdit d'accepter ou de relayer d'autres jetons ; le relais vers l'API est un passage direct du même jeton, acceptable parce que son `aud` nomme les deux (arbitrage §6 du plan) — à reporter dans la documentation de sécurité quand elle existera (aucun `SECURITY.md` aujourd'hui).

## Reste à faire

Recette avec un vrai client (Inspector, Claude Desktop, claude.ai) sur la pile `tribly-e2e` : régler `PEDALONS_OAUTH_RESOURCES` (par exemple `http://localhost:<port>/mcp`) et `PEDALONS_OAUTH_CLIENT_METADATA_ENABLED=true` dans `docker-compose.e2e.yml` ou son `.env` (pas `docker-compose.yml`), lancer `pedalons-mcp serve`, vérifier le consentement, le jeton à deux `aud`, la montée de scope par le 403 et le comportement réel de chaque client face à CIMD et à l'union des scopes. En production, ces deux réglages et le service reviennent à `OPS-93`.
