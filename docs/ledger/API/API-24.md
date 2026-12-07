---
id: API-24
title: "URLs d'images signées"
status: out
group: "Cache, fraîcheur et images — quatre briques indépendantes"
---

## Écarté

| ID | Sujet | Décision | Ce que ça implique |
|---|---|---|---|
| `API-24` | **URLs d'images signées et à durée de vie** (`?sig=&exp=`, chantier C.3 du [document d'API archivé](../../plans/archive/2026-07-26-api-v2-livraison-et-suites.md)) : HMAC sur `(chemin, expiration)`, pour que l'autorisation d'une image ne dépende plus de la session | Écarté le 7 décembre 2026 avec le propriétaire | Les trois gains attendus n'existent pas ou sont déjà là. **Cache de l'app** : `CachedNetworkImage` (4.1.1) a pour clé l'URL seule, pas l'en-tête `Authorization` ; une rotation du jeton n'invalide rien. **Cache long** : les images sont déjà gardées un an, l'URL changeant avec le fichier (`?v=`, `API-128`). **CDN** : il n'y en a pas. Une URL qui expire irait à l'inverse : nouvelle clé de cache à chaque échéance, donc des images retéléchargées, et une image cassée sans erreur lisible sur un écran resté ouvert. Surtout, un lien copié ouvrirait une image d'équipe privée à qui n'a pas de compte, et à une personne sortie de l'équipe, jusqu'à l'échéance ; aujourd'hui l'accès est vérifié à chaque requête (`AssetAccessChecker`). La signature des appels internes à imgproxy est un autre sujet, livré sous `AUD-9`. À rouvrir si un CDN est mis devant les images |
