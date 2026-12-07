---
id: API-61
title: "Mettre l'intégration Garmin OAuth 2.0 en conformité"
status: done
done: 2026-12-07
group: "Garmin"
e2e: none
recette: prod:done
---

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

Sorti de cette entrée : la conformité de l'envoi (401, taille, webhooks, `activityType`) et la
reconnexion des 5 personnes sont dans `API-252`, le retrait d'OAuth 1.0a dans `API-253`.
