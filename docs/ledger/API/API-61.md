---
id: API-61
title: "Mettre l'intégration Garmin OAuth 2.0 en conformité"
status: open
group: "Garmin"
kind: code
priority: P1
e2e: none
recette: garmin:todo prod:todo
verified: 2026-12-07
---

## Reste à faire

`API-61` **Mettre l'intégration Garmin OAuth 2.0 en conformité** — OAuth 1.0a est retiré par Garmin
le 31 décembre 2026. Depuis le 2026-12-07 la production est en OAuth 2.0 sur une **nouvelle app**
Garmin (voir « Livré ») ; les 5 connexions OAuth 1.0a d'avant la bascule attendent que chaque
personne reconnecte Garmin.

Ce qu'il reste dans le code (`infrastructure/gps/GarminClient.java`, `service/gps/GpsService.java`) :
- **Codes d'erreur** : la synchronisation automatique (`API-120`) distingue déjà 401 et 412
  (connexion à reconnecter) et 429 (pause selon `Retry-After`) ; l'envoi manuel les confond
  encore (`API-126`). Reste, propre à Garmin : un 401 (jeton révoqué) devrait
  supprimer la connexion plutôt que la laisser « à reconnecter » ; la revue de production
  vérifie la gestion des quotas.
- **Taille des parcours** : ~10 000 points au plus, 100 m au plus entre deux, un point tous
  les 100 m recommandé — rien ne le vérifie ni ne rééchantillonne.
- **Webhooks** désinscription et changement de permissions (Start Guide §2.6) : sans eux une
  connexion révoquée côté Garmin reste « connectée » jusqu'au premier 401.
- **`activityType`** toujours `ROAD_CYCLING` (biketeam le tirait du type de carte), et le D+
  de `GarminCourseConverter` saute un point à 0 m exactement (`prevEle != 0` sert de « pas
  d'altitude »).

- **Code de conversion devenu sans objet** : `GarminTokenMigration`, sa tâche planifiée,
  `exchangeToken` et la colonne `legacy_oauth1_secret_encrypted` ne servent plus en production ; à
  retirer, avec le reste d'OAuth 1.0a, quand plus aucun domaine ni connexion n'y est.

Hors code : prévenir les 5 personnes, suivre leur reconnexion, et vérifier si la nouvelle app peut
modifier ou supprimer un parcours créé par l'ancienne (sinon, doublons chez Garmin). Taille : M.

## Livré

**Bascule en production le 2026-12-07, par une nouvelle app Garmin** : l'app OAuth 1.0a n'a pas pu
être convertie. Nouveau client ID, donc échange des jetons impossible (401, `Invalid signature`).
Connexion, création et mise à jour d'un parcours en OAuth 2.0 vues dans les journaux. En base, avec
accord : `legacy_oauth1_secret_encrypted` vidé (plus de tentative de conversion) et les 5 anciennes
connexions marquées `sync_reconnect_required_at`. « Reconnecter » garde le réglage d'envoi
automatique ; un envoi manuel avant cela supprime l'ancienne connexion, réglage compris.

Branche `feat/garmin-oauth2-migration` (2026-12-02, contrat inchangé, migration
`V103__garmin_oauth1_legacy_secret.sql`, colonne nullable seulement) :
- **Secret OAuth 1.0a gardé à la bascule** : `DomainGpsCredential.legacyOauth1SecretEncrypted`.
  Passer le credential Garmin de `OAUTH1` à `OAUTH2` y range la consumer secret et **exige** un
  nouveau secret (`GPS_CLIENT_SECRET_REQUIRED` sinon) ; revenir à `OAUTH1` le vide (et le
  restaure comme secret si aucun n'est donné).
- **Échange de jetons** (`GarminOAuth1Client.exchangeToken`, `POST …/partner-gateway/rest/user/token-exchange`
  signé par `OAuth1Signer`) et **conversion** (`GarminTokenMigration.convertNow`) dans **une
  transaction à elle**, ligne verrouillée et relue : les jetons émis par Garmin ne sont jamais
  perdus au rollback d'un appelant, et deux backends n'échangent pas deux fois. L'id de connexion,
  `autoSync` et les lignes de suivi restent. Appelée avant l'envoi manuel, avant chaque étape de la
  synchronisation, et par la tâche `GarminTokenMigrationScheduler` (50 au plus par minute,
  `pedalons.gps.garmin-migration.enabled` / `per-run`, pause sur 429).
- **Un refus ne prouve rien tant qu'aucun échange n'a réussi** sur le domaine : un mauvais secret
  ou une app pas encore convertie se refusent comme un jeton révoqué. Avant le premier succès,
  rien n'est marqué ni supprimé, et 5 refus coupent la tâche 30 min (journal d'erreur).
- **User ID Garmin** (`GET …/wellness-api/rest/user/id`) stocké dans `externalUserId` après la
  connexion OAuth 2.0 et après la conversion, au mieux ; un rafraîchissement le complète.
- **Désinscription** (`DELETE …/wellness-api/rest/user/registration`, `GpsServiceClient.deregisterUser`)
  à la déconnexion et à l'effacement du compte, hors transaction, erreurs ignorées, dans le budget
  de 20 s de l'effacement ; une connexion pas encore convertie est désinscrite en OAuth 1.0a.
- **Marge de rafraîchissement** portée à 600 s (`GpsServiceConnection.isTokenExpired`).

Politique de confidentialité alignée le 2026-12-07 (FR et EN) : User ID Garmin, désinscription à la
suppression du compte, aucune donnée Garmin traitée par une IA. En production le même
jour ; le formulaire Garmin pointe vers `/privacy`.

Tests verts le 2026-12-02 : `GarminTokenMigrationTest`, `GarminTokenMigrationSchedulerTest`,
`GarminUserIdAndDeregistrationTest`, ajouts à `AdminGpsCredentialResourceTest`. L'échange réel
avec Garmin n'est pas testé. **À ne pas défaire** : la conversion garde sa propre transaction ;
aucun refus n'est pris pour un jeton révoqué avant un premier échange réussi ; garder le code
OAuth 1.0a tant qu'un domaine peut y être.
