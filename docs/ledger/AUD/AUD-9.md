---
id: AUD-9
title: "imgproxy ne sert que les URLs signées par le backend"
status: open
kind: recette
priority: P2
e2e: web:green
recette: prod:todo
verified: 2026-12-07
---

## Reste à faire

Déployer en staging puis en production en suivant « Signed imgproxy URLs » de
[`OPERATIONS.md`](../../OPERATIONS.md) : les deux secrets et
`IMGPROXY_TRUSTED_SIGNATURES=insecure` dans le `.env`, le déploiement, le redémarrage de Varnish,
puis **un second déploiement sans cette valeur** — avant lui, rien n'est protégé. Constater alors
qu'une vignette s'affiche, qu'une photo s'envoie, et qu'une URL `/insecure/…` demandée à imgproxy
depuis le réseau de la pile répond 403.

## Livré

`AUD-9` **imgproxy ne sert que les URLs signées par le backend** (audit de février 2026, I17 ;
7 décembre 2026, contrat inchangé, pas de migration) — imgproxy lit tout le bucket : sans
signature, quiconque l'atteignait sur le réseau de la pile lisait les fichiers de toutes les
équipes, sans les contrôles d'accès du backend.

- **`ImgProxySigner`** signe les trois appels d'`ImgProxyClient` (HMAC-SHA256, `IMGPROXY_KEY` et
  `IMGPROXY_SALT`, un tirage de 32 octets en hexadécimal chacun, par environnement). Créé au
  démarrage : une clé mal formée fait échouer le déploiement, pas chaque image. `docker-compose.yml`
  exige les deux valeurs (`:?`).
- **La source part en base64url**, plus en `plain/s3://…` : la signature porte sur le chemin exact,
  et rien n'y est à échapper entre le client REST, Varnish et imgproxy.
- **Un 403 d'imgproxy au réencodage n'est plus un « format invalide »** (`S3StorageService`) : c'est
  une clé qui diffère des deux côtés ; l'envoi échoue en erreur serveur et le rattrapage des
  métadonnées (`API-43`) réessaie au lieu de classer l'image illisible.
- **Les images de contenu sont servies en `Cache-Control: private, max-age=31536000`**
  (`UploadedContentHeaders.image`) : la réponse d'imgproxy, relayée telle quelle, disait `public`
  même pour une équipe privée. Pour toutes, pas selon la visibilité : un brouillon est `PUBLIC` sans
  être lisible, et aucun cache partagé n'est devant l'API. Avatars et vignettes d'aperçu GPX, lisibles
  par leur seul lien, gardent l'en-tête d'imgproxy.

**À ne pas défaire** : aucun mode non signé dans le code ; `IMGPROXY_TRUSTED_SIGNATURES` ne sert qu'à
la transition et au retour à un commit antérieur. Les URLs données aux clients ne sont pas signées,
exprès (`API-24`). Tests : `ImgProxySignerTest`, `UploadedContentHeadersTest`,
`AssetResourceTest.downloadTeamImage_asOwner_shouldSucceed` ; `MinioTestResource` démarre imgproxy
avec une clé, si bien que tout test qui stocke ou sert une image éprouve la signature. Vu sur la pile e2e le
7 décembre 2026 (`flow-posts`, `flow-ads`, `ads-browse`, `flow-account` au vert) : 118 réponses
d'imgproxy, toutes en 200, le réencodage toujours hors du cache de Varnish, une URL `/insecure/…`
refusée en 403.
