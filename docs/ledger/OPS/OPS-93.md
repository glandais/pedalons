---
id: OPS-93
title: "Déployer le serveur MCP : DNS mcp.pedalons.fr, service dans la pile, réglage du backend"
status: open
size: "S"
group: "Serveur MCP (plan du 2026-12-20)"
kind: externe
priority: P3
verified: 2026-12-20
---

## Reste à faire

`OPS-93` **Déployer le serveur MCP : DNS mcp.pedalons.fr, service dans la pile, réglage du backend** — staging est ouvert (voir « Livré »). Reste la **production**, opération à décider : poser dans `~/prod/.env` `MCP_VHOST=mcp.pedalons.fr`, `PEDALONS_OAUTH_RESOURCES=https://mcp.pedalons.fr/mcp` et `PEDALONS_OAUTH_CLIENT_METADATA_ENABLED=true`, déployer, puis remplacer dans `/etc/caddy/Caddyfile` la ligne `respond … 503` du bloc `mcp.pedalons.fr` par `reverse_proxy 127.0.0.1:8090` (marche : `docs/OPERATIONS.md`, « The MCP server »). À faire après la recette avec un vrai client sur staging (`MCP-2`, `API-306`, `MCP-3`) et la publication du paquet (`MCP-5`). À contrôler aussi : que `mcp` ne puisse pas être pris comme nom d'alias d'équipe.

## Livré

**Le service dans la pile** (2026-12-20, commit `e2c37daa8`) : service `mcp` de `docker-compose.yml` (lecture seule, routeur traefik `Host` de priorité 300, limite de débit `ratelimit-mcp`, 192 Mo), lancé seulement là où `.env` nomme `MCP_VHOST` (`MCP_REPLICAS`, posé par `scripts/deploy.sh` ; 0 ailleurs, sous profil `mcp` sur un poste et sur la pile e2e) ; `deploy.sh` refuse un déploiement où `PEDALONS_OAUTH_RESOURCES` ne liste pas `https://<MCP_VHOST>/mcp`, et attend le service comme le backend ; `build.sh` construit `pedalons-mcp` avec le reste ; le service joint l'API par le réseau de la pile (`PEDALONS_API_URL=http://backend:8080`, que le paquet accepte en `http` pour ce seul réglage, `http.test.ts`), le nom public passant dans `X-Forwarded-Host`.

**À ne pas défaire** : Caddy ne pointe un nom vers traefik qu'une fois le service en place (les autres routeurs de traefik lisent le chemin, pas l'hôte : le site entier répondrait sous ce nom) ; la ressource est comparée à l'octet, d'où le contrôle de `deploy.sh` ; pas de sauvegarde de `.env` dans le checkout (`deploy.sh` refuse un checkout modifié).

**Staging ouvert le 2026-12-20** : trois clés dans `~/staging/.env` (sauvegarde `~/staging.env.bak-20261220-mcp`), déploiement du commit `e2c37daa8` sans retour arrière, bloc Caddy de `mcp.staging.pedalons.fr` passé à `reverse_proxy 127.0.0.1:8089` (sauvegarde `Caddyfile.bak-20261220-mcp-staging`). Constaté de l'extérieur : `/healthz` répond `ok`, les métadonnées de ressource nomment `https://mcp.staging.pedalons.fr/mcp` et `https://staging.pedalons.fr`, un `POST /mcp` sans jeton répond `401` avec `resource_metadata` et `scope`, un chemin du site sous ce nom répond 404, la découverte de staging annonce `client_id_metadata_document_supported: true`, aucune erreur au journal du backend ni `discovery-failed` à celui du service. Non constaté : un appel d'outil avec un vrai jeton (il faut un compte de staging et un client).

Fait le 2026-12-20, sur l'hôte : les enregistrements `A` de `mcp.pedalons.fr` et de `mcp.staging.pedalons.fr` (créés par le propriétaire, vers l'adresse de l'hôte) ; deux blocs dans `/etc/caddy/Caddyfile` (sauvegarde `Caddyfile.bak-20261220-mcp`), chacun avec `import pedalons_access_log` vers son propre journal (`pedalons-mcp-access`, `pedalons-mcp-staging-access`, couverts par la rotation `*-access.log`), et `X-Robots-Tag: noindex, nofollow` sur staging. Les certificats sont émis. **Les deux noms répondent `503` exprès** tant que le service n'existe pas : pointer un nom vers traefik avant qu'un routeur ne le prenne servirait le site entier sous ce nom. Au déploiement du service, remplacer la ligne `respond` par `reverse_proxy 127.0.0.1:8089` (staging) ou `127.0.0.1:8090` (production), puis `caddy validate` et `systemctl reload caddy`. Le backend et les piles ne sont pas touchés : `PEDALONS_OAUTH_RESOURCES` et `PEDALONS_OAUTH_CLIENT_METADATA_ENABLED` restent éteints. L'identifiant de ressource sera `https://mcp.staging.pedalons.fr/mcp` et `https://mcp.pedalons.fr/mcp`. À contrôler avec le service : que `mcp` ne puisse pas être pris comme nom d'alias d'équipe.
