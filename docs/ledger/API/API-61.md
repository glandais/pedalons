---
id: API-61
title: "Mettre l'intégration Garmin OAuth 2.0 en conformité"
status: open
group: "Garmin"
kind: code
priority: P1
e2e: none
recette: garmin:todo prod:todo
verified: 2026-12-02
---

## Reste à faire

`API-61` **Mettre l'intégration Garmin OAuth 2.0 en conformité** — **échéance : OAuth 1.0a est
retiré le 31 décembre 2026**, les applications non migrées seront désactivées (dernier rappel de
Garmin reçu le 2 décembre 2026). Le blocage d'origine (programme OAuth 2.0 fermé aux nouvelles
applications) ne s'applique pas : Garmin **convertit une application existante** (l'app
« Pedalons » de l'entreprise « Brevets », en OAuth 1.0 au niveau Evaluation) sur demande à
`connect-support@developer.garmin.com` avec sa consumer key ; un nouveau secret OAuth 2.0 apparaît
alors dans le portail. D'après leur guide de migration (« OAuth2 Migration Guide », 2 pages, portail
développeur, onglet Documentation) :
- les connexions OAuth 1.0a continuent de marcher pendant la conversion ; ensuite toute nouvelle
  connexion passe par OAuth 2.0 ;
- chaque connexion existante s'échange sans nouveau consentement :
  `POST https://apis.garmin.com/partner-gateway/rest/user/token-exchange`, signé OAuth 1.0a
  (consumer key + jeton de la personne), 200 appels par minute, réponse OAuth 2.0 standard ; le
  jeton OAuth 1.0a reste valable 30 jours après l'échange ;
- le jeton n'identifie plus la personne : il faut son User ID.

Ordre prévu : demande de conversion au support (en attente) ; code de l'échange, de l'identifiant et
de la désinscription (branche `feat/garmin-oauth2-migration`) ; à la réponse de Garmin, nouveau
secret saisi dans l'admin et bascule du protocole, puis conversion des connexions existantes.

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

Hors code : la conversion de l'app par Garmin, puis la bascule dans l'admin et le suivi en
production de la conversion des connexions. Les points 401, quotas, taille et `activityType`
valent aussi en OAuth 1.0a. Taille : M.

## Livré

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
suppression du compte, aucune donnée Garmin traitée par une IA. À déployer avant l'envoi du
formulaire Garmin, qui pointe vers `/privacy`.

Tests verts le 2026-12-02 : `GarminTokenMigrationTest`, `GarminTokenMigrationSchedulerTest`,
`GarminUserIdAndDeregistrationTest`, ajouts à `AdminGpsCredentialResourceTest`. L'échange réel
avec Garmin n'est pas testé. **À ne pas défaire** : la conversion garde sa propre transaction ;
aucun refus n'est pris pour un jeton révoqué avant un premier échange réussi ; garder le code
OAuth 1.0a tant qu'un domaine peut y être.
