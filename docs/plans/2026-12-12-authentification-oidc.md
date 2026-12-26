# Authentification : se rapprocher d'OIDC, déclarer ses applications, des scopes, les domaines d'équipe

Plan du 2026-12-12, issu d'un audit en lecture seule du backend, du site et de l'app (commit `93a57ba32`, contrat
`19.0.1`). Hors périmètre : l'appairage des compteurs GPS (Karoo, Garmin) et les jetons de calendrier ICS. Rien
n'était codé à cette date ; le lot 1 l'a été le jour même (contrat `19.2.0`, suite backend et e2e verts, recette et deux
déploiements à faire) ; le lot 4 l'a été le 2026-12-14 (contrat `21.0.0`, tests backend, e2e web et Patrol verts, recette à faire).

**État au 2026-12-19.** Lots 1 à 4 codés et en production (`21.11.0` le 2026-12-18), le réglage
`PEDALONS_AUTH_JWT_OIDC_FORM` allumé sur staging (2026-12-14) et en production (au plus tard le 2026-12-15) :
les deux déploiements du lot 1 sont faits, et l'ancienne forme des jetons est retirée avec le réglage (`API-273`,
commit `5cac4b5`, sans changement de contrat, déployé sur staging et en production le 2026-12-19 avec le contrat
`21.12.0`, monté par d'autres entrées) : le backend n'émet et n'accepte plus que la forme cible, et le réglage
n'existe plus. Lot 5 (`API-271`) mis de côté le 2026-12-14. Reste, chacun sous son
entrée : les recettes en production et sur appareils (`API-201`, `API-268`, `API-269`, `API-270`, `MOB-248`,
`MOB-251`, `API-291`, `SEC-60`, `MOB-250`), le
cookie de session passé sous `__Host-` (`SEC-61`, en production depuis le 2026-12-19 ; reste `SEC-63`, pas avant le 2027-01-18), l'e2e de déconnexion immédiate à reprendre (`API-268` ; ses tests backend sont écrits depuis le
2026-12-20), et les suites du lot 4 (`API-275`, `API-276`,
`API-202`). Le ledger fait foi ; les sections ci-dessous gardent la conception.

Ledger : `API-201` (rouverte), `API-268` à `API-271`, `API-273`, `API-274`, `WEB-316`, `WEB-317`, `MOB-248`,
`MOB-251`, `SEC-61`, `LEGAL-31` ; les défauts
relevés au passage sont `SEC-56` à `SEC-59`, `SEC-60`, `API-272`, `MOB-247`, `MOB-249` et `MOB-250`.

## 1. Constat

Pédalons est déjà un serveur d'autorisation OAuth 2.0 : code d'autorisation et PKCE `S256` obligatoire (`API-199`),
avec un écran de consentement sur le site et dans l'app (`API-200`). Ce flux ne sert qu'aux applications externes.

| Client | Comment il s'authentifie aujourd'hui |
|---|---|
| Site | Identifiants postés à `/api/auth/*`, JWT de 15 min en mémoire, refresh token de 30 jours en cookie `HttpOnly` lié à l'hôte, relu par le rendu serveur |
| App mobile | Identifiants saisis dans des écrans natifs, refresh token dans le stockage sécurisé, envoyé par l'en-tête `X-Refresh-Token` ; un seul serveur, fixé à la compilation |
| Application externe | `/oauth/authorize` puis `POST /api/oauth/token` ; `client_id` libre, toute `redirect_uri` sauf six schémas, aucun scope ; le jeton vaut la session du membre moins les opérations de compte et les droits de plateforme (`API-203`) |
| Domaine d'équipe (`DomainAlias`) | Son propre écran de connexion ; le JWT vaut sur l'alias comme sur son domaine parent (même `domainId`), mais le cookie et les passkeys sont liés à l'hôte exact : une session et des passkeys par hôte |

Écarts avec OAuth 2.1 et OIDC, lus dans le code :

- **Clients** : aucun enregistrement, `redirect_uri` comparée à rien (`OAuthService.checkRedirectUri`). « Refuser »
  envoie le navigateur vers la `redirect_uri` reçue, sans passer par le serveur (`deniedRedirect`,
  `frontend/src/lib/oauthAuthorize.ts`) : un redirecteur ouvert après un clic.
- **Jetons** : `sub` est l'e-mail, modifiable et non unique entre domaines (`JwtService`, `DeviceJwtService`) ; `iss`
  vaut `pedalons` pour tous les domaines ; pas d'`aud` ; une seule paire de clés, sans `kid` ni JWKS, remplacée à sec.
- **Endpoints absents** : découverte, `userinfo`, `id_token`, révocation (RFC 7009), `iss` dans la réponse
  d'autorisation (RFC 9207).
- **Renouvellement d'une application** : `client_id` n'est ni exigé ni comparé (`OAuthService.refresh`).
- **Consentement** : un clic, jamais mémorisé, sans scope.

## 2. Décisions du 2026-12-12

| Sujet | Décision |
|---|---|
| `API-201` | **Rouverte** : enregistrement des applications, `redirect_uri` en correspondance exacte, scopes |
| Qui déclare une application | Tout membre connecté, depuis son profil, avec un plafond par compte |
| Applications non enregistrées | **Coupure nette** à la livraison du lot 2 : seul un client enregistré obtient un code, les sessions `oauth:` existantes sont révoquées |
| Scopes | Un découpage grossier : `openid`, `profile`, `email`, `read`, `participate`, `content`, `team_admin` ; le consentement est mémorisé |
| Consentement limité à des équipes | Plus tard, lot séparé (`API-271`) |
| Site principal | Garde sa connexion actuelle (cookie `HttpOnly` et JWT en mémoire) : il ne passe pas par le flux PKCE |
| App mobile | Garde ses écrans natifs et son protocole ; elle profite du socle de jetons |
| Domaine d'équipe | **L'écran d'authentification est sur le domaine principal, et lui seul** ; l'alias reçoit un code |

Ces décisions reviennent sur trois lignes « À ne pas défaire » d'`API-199` : pas d'enregistrement, pas de scopes,
aucun contrôle de `redirect_uri`. Le reste d'`API-199` tient : PKCE `S256` obligatoire, code de cinq minutes haché et
à usage unique, session `oauth:` renouvelée sur `/api/oauth/token` seulement, pas de `securityScheme` OAuth2 dans le
contrat, `PairedDeviceType` sans valeur nouvelle. `API-203` et `API-94` tiennent aussi.

Écartés le même jour :

- **Le site principal en client PKCE** : un aller-retour de plus et une refonte du rendu serveur et des e2e, pour un
  modèle déjà proche de celui que recommande « OAuth 2.0 for Browser-Based Apps » (le jeton de renouvellement hors de
  portée du script).
- **L'app en navigateur système (RFC 8252)** : la connexion native disparaîtrait, et une version déjà installée n'a
  aucun écran « mettez à jour » avant connexion (`AppOutdatedBanner` n'est posé que dans `MainShell`).
- **Clients confidentiels, secrets, enregistrement dynamique (RFC 7591)** : tous les clients sont publics, PKCE fait
  foi.
- **Un découpage fin par ressource** (41 scopes) : illisible sur un écran de consentement.
- **Deux écrans de connexion sur un alias** (local et central) : deux chemins à tenir et à tester.

## 3. Lots

L'ordre est 1, 2, puis 3 et 4 dans l'ordre qu'on veut (ils ne dépendent que de 2), 5 en dernier.

### Lot 1 — socle OIDC (`API-268`)

État : codé (2026-12-12), suite backend et e2e verts le jour même ; les deux déploiements faits (staging le 2026-12-14, production au plus tard le 2026-12-15), puis l'ancienne forme et le réglage retirés (`API-273`, 2026-12-19) ; reste la recette (`API-268`), `docs/OPERATIONS.md` « Token form (API-268, API-273) ».

Ce que tout le reste suppose : un jeton qu'un tiers peut vérifier et attribuer.

- **`sub`** devient l'identifiant de la personne (le TSID du claim `userId`), pour tous les jetons. Le code résout
  déjà par `userId` (`API-73`). Relu le 2026-12-12 : le backend ne lit que les claims `userId` et `domainId`, jamais
  le nom du principal, et ni le site, ni l'app, ni le Karoo, ni le Garmin ne décodent le jeton.
- **`iss`** devient l'URL du domaine (`Domain.baseUrl`), celle du domaine parent pour un alias. `mp.jwt.verify.issuer`
  ne connaît qu'une valeur : la vérification passe dans `PedalonsQueryContext`, là où `domainId` est déjà comparé.
- **`aud`** : l'API du domaine pour un jeton d'accès, le `client_id` pour un `id_token`. Un jeton d'accès porte
  `typ: at+jwt` (RFC 9068) et l'API refuse tout autre type : un `id_token` signé de la même clé ne doit jamais ouvrir
  l'API.
- **Clés** : un `kid` par clé, un JWKS public sous `/api/oauth/jwks`, deux clés acceptées pendant une rotation
  (aujourd'hui un remplacement sec, `AUD-10`).
- **Découverte** : `/.well-known/openid-configuration` et `/.well-known/oauth-authorization-server`, par domaine. Le
  site sert `/.well-known` en statique et Traefik n'envoie que `/api` au backend : une règle de plus, sous `labels`
  et `deploy.labels`.
- **`GET /api/oauth/userinfo`** : `sub`, `name` (`displayName`), `email`, `email_verified`, `picture` (`avatarUrl`),
  `locale` (`language`), `zoneinfo` (`timezone`). Jamais `platformRole`, `connectedServices` ni `plannerQuota`. Pas de
  `preferred_username` : aucun pseudo unique n'existe.
- **`id_token`** quand `openid` est demandé, avec `nonce`.
- **`POST /api/oauth/revoke`** (RFC 7009), et `iss` dans la réponse d'autorisation (RFC 9207).
- **Une déconnexion vaut aussitôt** (décision du 2026-12-12). Les jetons du site et de l'app portent l'identifiant de
  leur session, relue à chaque requête comme le fait déjà `DeviceSessionFilter` pour les applications et les
  compteurs : aujourd'hui ils restent valides jusqu'à quinze minutes après une déconnexion ou un changement de mot de
  passe. Ce `sid` ne doit pas faire d'eux des sessions déléguées : `@MemberSessionOnly` et les droits de plateforme
  se lisent sur `AuthSession.deviceClient`, plus sur la présence du claim.

Deux contraintes :

- **Déploiement en deux temps.** Les mises à jour sont progressives : pendant une minute l'ancien backend vérifie les
  jetons du nouveau. Une première version accepte l'ancien et le nouvel `iss`, l'ancienne et la nouvelle forme de
  `sub` ; la suivante émet les nouveaux. *(Fait : les deux étapes par le réglage `PEDALONS_AUTH_JWT_OIDC_FORM`,
  puis une troisième, `API-273`, qui a retiré l'ancienne forme et le réglage le 2026-12-19.)*
- **Les apps installées et les compteurs** lisent leur session dans la réponse, pas dans le jeton : rien ne casse
  pour eux tant que les endpoints `/api/auth/*` et `/api/device/oauth/*` ne bougent pas.

### Lot 2 — applications déclarées (`API-201`, `WEB-316`, `MOB-248`)

État : codé (2026-12-13), contrat `20.0.0`, migration `V123` (table `oauth_clients`, coupure nette des sessions et codes `oauth:`). Backend (gestion, lecture `GET /api/oauth/authorize`, `POST /api/oauth/userinfo`, liste admin, balayage nocturne, `OAuthClientDeletion`), site (« Mes applications », consentement refait, page admin, aide `external-apps`) et app (consentement, strict minimum) écrits, ainsi que leurs tests et les e2e `oauth-clients`, `oauth-oidc` et le Patrol `oauth_consent_test.dart` ; **suite backend (5 828 tests) et e2e web verts le 2026-12-13, Patrol vert depuis** ; déployé depuis (en production avec les lots 1 à 4), recette sur appareils et en production à faire (`API-201`, `MOB-248` ; `docs/OPERATIONS.md` « OAuth applications »). Décisions du propriétaire prises par défaut : le nom « Pédalons » refusé, « Mes applications » en sous-page du profil, une clause dans les conditions d'utilisation, pas d'e-mail au propriétaire quand l'administration supprime, le « Refuser » des apps 1.0.0 à 1.3.5 accepté tel quel, le nombre de personnes montré au propriétaire.

- **Une table de clients** par domaine : identifiant généré (jamais choisi), nom, propriétaire, de une à cinq URL de
  redirection. Dix clients au plus par compte. Supprimer un client révoque ses sessions et ses codes.
- **`redirect_uri` en correspondance exacte** avec une URL enregistrée. Sont acceptées à l'enregistrement : `https`,
  la boucle locale `http://127.0.0.1` et `http://[::1]` (le port est alors libre, RFC 8252 §7.3), et un schéma privé
  en nom de domaine inversé. Les contrôles d'`API-199` restent (schémas exécutables, fragment, `user@`, caractères
  invisibles).
- **Gestion** : `GET`, `POST`, `PUT`, `DELETE /api/users/me/oauth-clients`, en `@MemberSessionOnly` — une application
  n'en déclare pas une autre. Sur le site, Profil > « Mes applications » ; pas d'écran dans l'app.
- **La validation passe au serveur.** La page de consentement demande au backend ce qu'elle doit montrer (le nom
  enregistré, l'URL de retour validée, les scopes) avant d'afficher quoi que ce soit. Un `client_id` inconnu ou une
  `redirect_uri` non enregistrée donne une erreur sur place, sans redirection (RFC 6749 §4.1.2.1) : « Refuser » ne
  renvoie plus que vers une URL enregistrée, et le redirecteur ouvert disparaît.
- **L'écran ne nomme pas le propriétaire** d'une application : le nom d'un membre n'atteint jamais un non-membre
  (`API-144`). Il dit que l'application n'est pas vérifiée par Pédalons.
- **Le renouvellement exige `client_id`** et le compare à celui de la session.
- **Coupure** : la migration supprime les sessions `oauth:` existantes ; elle reste lisible par la version
  précédente. Les scripts d'import du propriétaire passent par une session du site, ils ne sont pas touchés.
- **Abus** : un membre peut déclarer une application d'hameçonnage dont l'écran de consentement est légitime. Le
  plafond, la mention « non vérifiée » et une liste des clients pour l'admin de la plateforme (lire, supprimer) en
  tiennent lieu de garde-fou.

`API-202` (CORS pour une application dans un navigateur) reste une décision à part : les origines des URL
enregistrées donnent enfin une liste à laquelle ouvrir le CORS sans cookie.

### Lot 3 — domaines d'équipe (`API-269`, `WEB-317`)

État : codé (2026-12-13), contrat `20.1.0`, migration `V124` (additive : `auth_sessions.alias_id`, `auth_tokens.return_alias_id` et `return_path`). Backend (`/api/auth/central/*`, `@MainSiteOnly`, session liée à son alias, `continueTo`), site (`/connexion/site`, redirections de `entry-server.tsx`, `LoginForm`, pages de compte, déconnexion, aide `sign-in`) et leurs tests écrits, ainsi que l'e2e `central-sign-in` ; **suite backend (5 965 tests) et e2e web verts le 2026-12-13** ; déployé depuis (premier alias en production : `gaby.pedalons.fr`, 2026-12-19), recette sur un alias de staging à faire (`API-269`, `docs/OPERATIONS.md` « Team domains (aliases) »). Le premier alias supposait le lot 1 à sa deuxième étape (`PEDALONS_AUTH_JWT_OIDC_FORM=true`), acquise depuis et rendue inconditionnelle par `API-273` ; il supposait aussi `SEC-61`, en production depuis le 2026-12-19. Décisions du propriétaire prises par défaut : le risque résiduel d'un alias accepté avec ses atténuations, tout compte du domaine parent peut se connecter sur un alias, e-mails inchangés, alias de recette sous `pedalons.fr`, `__Host-refresh_token` en entrée à part.

L'alias devient un client interne du domaine principal. Le backend est le même derrière les deux hôtes : c'est lui
qui tient le secret de l'échange, pas le script de la page.

1. Sur l'alias, « Se connecter » appelle `GET /api/auth/central/start?next=…`. Le backend tire `state` et le
   vérifieur PKCE, les garde dans un cookie `HttpOnly` court sur l'alias (le précédent est le cookie `gps_oauth`),
   et redirige vers l'écran du domaine principal.
2. Le domaine principal authentifie la personne, ou la reconnaît si elle y a déjà une session, puis renvoie un code
   à l'alias. Pas d'écran de consentement : le client est interne.
3. `GET /api/auth/central/callback` sur l'alias vérifie `state`, échange le code, ouvre une **session de membre**
   (`deviceClient` nul ; son jeton porte `sid` et l'`iss` du domaine parent) et pose le cookie `refresh_token` de l'alias, puis renvoie vers `next` (validé comme `safeNextPath`).

Règles :

- **Le client interne n'est pas dans la table du lot 2** : il se déduit du `DomainAlias` actif, son unique URL de
  retour est `<baseUrl de l'alias>/api/auth/central/callback`. Un code émis pour lui ouvre une session complète :
  c'est la seule voie qui le fait, et elle ne s'ouvre à aucune autre URL.
- **Sur l'alias, `/connexion` redirige**, côté serveur. Inscription, activation, mot de passe oublié et
  réinitialisation se font aussi sur le domaine principal, avec retour sur l'alias. Le retour doit survivre à
  l'e-mail d'activation : aujourd'hui `VerifyEmailPage` finit sur l'accueil et `?next=` est perdu.
- **Les passkeys n'ont plus qu'un RP ID**, celui du domaine principal ; on les gère là. Une passkey créée sur un
  alias cesserait de marcher, et `Passkey` ne garde pas le RP ID de sa création ; mais aucun alias n'existe (§5) :
  rien n'est à migrer tant que le lot sort avant le premier.
- **Se déconnecter d'un alias** ferme la session de l'alias, pas celle du domaine principal. « Déconnecter tous les
  appareils » ferme tout.
- **L'app mobile ne change pas** : elle ne connaît que le domaine principal.
- **Une session déjà ouverte sur le domaine principal ne suffit jamais seule** : la page centrale montre « Continuer en
  tant que … » (un clic), et l'émission du code exige le jeton porteur, jamais le cookie seul ; après une connexion
  saisie sur cette page même, le code part sans clic de plus. Aucun lien n'ouvre une session.
- **La session d'alias est liée à son alias** (`auth_sessions.alias_id`) : elle ne se renouvelle que sur lui, ses jetons
  d'accès ne valent que sur lui (lus à chaque requête sur la session, donc le `sid` du lot 1 à sa deuxième étape), et
  les droits de plateforme ne s'exercent jamais sur un alias.
- **Désactiver ou supprimer un alias révoque ses sessions** et supprime ses codes en attente ; réactiver ne rouvre rien.
  Ce que les sessions ont fait avant la coupure reste (invitations, rôles, webhook, jeton de calendrier, appareil de
  notification, contenu) : `backend/SECURITY.md`.
- **Sur un alias, rien n'authentifie plus** : dix-huit opérations (connexion, inscription, e-mails d'authentification,
  cérémonies de passkey, consentement OAuth, changement d'adresse, approbation d'un appairage) portent `@MainSiteOnly`
  et répondent 403 `SIGN_IN_ON_MAIN_SITE` ; `MainSiteOnlyTest` garde la liste par réflexion.
- **Le cookie de liaison est `__Host-central_signin`** : le préfixe interdit à un sous-domaine voisin d'en poser un
  (connexion forcée dans le compte d'un autre). Le cookie de session porte le même préfixe
  depuis `SEC-61` : `__Host-refresh_token` quand `pedalons.auth.cookie.secure` est vrai (l'ancien nom `refresh_token`
  n'est lu que 30 jours, hors alias, puis disparaît), lu dans l'en-tête `Cookie` brut coupé sur `;` seul.
- **Le retour survit à l'e-mail** : `returnTo` à l'inscription et au mot de passe oublié, gardé sur le jeton e-mailé,
  rendu par l'activation et la réinitialisation sous `continueTo`. L'app l'ignore (`MOB-251`). Un lien
  **mort** porte en plus l'indice `site=alias:<tsid>` (jamais le chemin), que sa page échange contre le `start` de
  l'alias par `GET /api/auth/central/restart` (`API-291`, 2026-12-17).

### Lot 4 — scopes et consentement (`API-270`, `WEB-316`, `MOB-248`, `LEGAL-31`)

État : codé (2026-12-14), contrat `21.0.0`, migration `V125` (additive : `auth_sessions.scope`, table `oauth_consents`). Backend (`DelegatedScopeFilter`, `@RequiresScope` et `@NoScopeRequired` sur les 306 opérations, accord mémorisé, émission sans écran, `GET`/`DELETE …/authorized-applications`), site (écran de consentement, « Applications autorisées »), app (écran natif, « Applications autorisées », garde de `prompt=none`), textes légaux et aide, avec leurs tests ; **suite backend (6 116 tests) et e2e web verts le 2026-12-14, Patrol vert depuis** ; recette au navigateur et au téléphone faite le 2026-12-14, Android, iOS et production à faire. Décisions du propriétaire prises par défaut : une app 1.0.0 à 1.3.5 sans `scope` reçoit les sept scopes sans accord mémorisé, 12 mois de conservation d'un accord inutilisé, lot 4 livré avec le lot 2 si la recette de celui-ci n'est pas faite, le flux appareil borné le même jour sur décision du propriétaire (`SEC-62` : une session de compteur ne peut appeler que `/api/device/**` et les opérations sans scope), un accord donné pour une adresse locale tenu à part de l'émission sans écran (`oauth_consents.silent_scopes`, migration `V126`), `prompt=none` sans accord : une carte et un clic (`OFFER_RETURN`). Préalable au déploiement : l'étape 1 du lot 1 en production, et `scope=…` ajouté à l'URL d'autorisation d'« Organisons ». Déployé depuis (en production au plus tard avec `21.11.0`, le 2026-12-18) ; la recette reste (`API-270`).

Un scope ne donne jamais un droit : il se croise avec le rôle réel de la personne dans chaque équipe.

| Scope | Ce qu'il ouvre | Opérations (ordre de grandeur) |
|---|---|---|
| `openid`, `profile`, `email` | L'identité : `id_token`, `userinfo`, lire et modifier son profil | 8 |
| `read` | Lire ce que la personne peut lire : équipes, sorties, voyages, parcours, publications, notifications | 69 |
| `participate` | Agir comme membre : rejoindre et quitter, commenter, annonces, signaler | 35 |
| `content` | Agir comme organisateur : sorties, voyages, parcours, publications, planificateur, générateur | 55 |
| `team_admin` | Administrer une équipe : réglages, pages, tags, lieux | 12 |

Les chiffres sont ceux des annotations écrites, sur les 306 méthodes JAX-RS du contrat : 179 portent un scope, 41 sont `@NoScopeRequired` (anonymes, ou propres à la session du site et de l'app), 86 ne sont jamais délégables.

- **Jamais délégable**, quel que soit le scope : 86 opérations, les 33 d'administration de la plateforme (`@Admin`, posé sur chaque méthode), et 53 `@MemberSessionOnly` : les 16 d'`API-203`, les douze qu'a ajoutées `SEC-57` (webhook d'équipe, rôles des membres, invitations, suppression et renommage d'une équipe, appareils de notification), les quatre de « Mes applications », l'autorisation OAuth et centrale, puis les 17 que ce lot ajoute (les six purges définitives, la lecture et le téléchargement d'un export, la liste des passkeys et des appareils, l'impact d'une suppression de compte, la synchronisation automatique GPS, l'aperçu et la confirmation de la migration Biketeam, les invitations d'une équipe et l'ajout d'un membre par la plateforme) et les 2 nouvelles opérations « Applications autorisées ».
- **Où le contrôle s'applique** : sur la méthode JAX-RS, par une annotation de scope lue par un filtre.
  `DeviceSessionFilter` lit déjà la session de tout jeton qui porte `sid` : les scopes se chargent avec, sans
  requête de plus. `ArchitectureTest` exige une annotation de scope sur toute méthode de ressource qui n'est ni
  anonyme, ni `@MemberSessionOnly`, ni d'administration.
- **À qui il s'applique** : aux sessions `oauth:` seulement. Le site et l'app ne sont pas des sessions déléguées ;
  le Karoo et le Garmin gardent leurs droits actuels.
- **Stockage** : les scopes accordés sont sur le code d'autorisation et sur la session. Le claim `scope` du jeton
  est une information, la session fait foi (elle est déjà relue à chaque requête).
- **Demande** : `scope` est obligatoire ; un scope inconnu est refusé sur place, `400 OAUTH_SCOPE_INVALID`, sans redirection (depuis le contrat `23.0.0`, sans exception : le chemin hérité des apps 1.0.0 à 1.3.5 (138), qui n'en envoyaient pas, est retiré, `API-277`). `prompt=none` et `prompt=consent` sont acceptés ; `prompt=login` et `max_age` étaient refusés sur place (`OAUTH_REQUEST_UNSUPPORTED`) ; ils sont servis depuis `API-275` (contrat `23.2.0`), avec `auth_time` dans l'`id_token`.
- **Consentement mémorisé** par personne et par client. L'écran revient quand l'application demande un scope de
  plus, ou `prompt=consent`. Il revient **toujours** pour une URL de retour en boucle locale ou en schéma privé : là,
  rien ne garantit quelle application reçoit le code.
- **Le bloc `permissions` des entités** (`API-176`) reflète le scope : sans cela une application montre des boutons
  qui répondent 403.
  Le bloc d'équipe `TeamDetailDto.permissions` (créer une sortie, un voyage, un parcours, une publication, une
  annonce ; modifier l'équipe) fait de même depuis le contrat `21.4.0` (`API-279`).
- **Le contrat dit le scope de chaque opération** depuis la version `21.10.0` : `x-oauth-scope`, écrit au build depuis
  ces annotations (`API-278`).
- **Profil > Appareils et services** montre les scopes de chaque application.
- **La politique de confidentialité** décrit aujourd'hui ce qu'une application peut faire (`LEGAL-28`) : elle change
  avec ce lot.

### Lot 5 — consentement limité à des équipes (`API-271`)

État : **mis de côté le 2026-12-14** (décision du propriétaire), sans date ; rien n'est codé. Les lots 1 à 4 ne
l'attendent pas, et le lot 4 dit ce qu'il lui laisse (`API-271`).

Le lot cher. Le rôle d'une personne dans une équipe se calcule à trois endroits (`PedalonsQueryContext.getContext`,
la jointure de `TeamEntityRepository`, `MemberNamesVisibility`), plus une douzaine de services qui lisent
`UserTeamRepository` eux-mêmes. Hors des équipes consenties, tous doivent répondre comme pour un non-membre, sans
quoi des noms fuient par les listes transverses (`/api/publications`, `/api/routes`, les notifications, le flux de
changements). Le précédent à suivre est le site épinglé à une équipe (`ResolvedSite.pinnedTeamId`). Le consentement
désigne l'équipe par son identifiant : son slug change.

## 4. Défauts relevés par l'audit, indépendants des lots

Corrigés le 2026-12-12 : `SEC-57`, `SEC-58`, `SEC-59` (suite backend verte), `API-272` (contrat `19.0.2`),
`MOB-247` et `MOB-249` ; puis `SEC-56` et `SEC-60` (contrat `19.1.0`, suite backend verte ; pour `SEC-60`, e2e verts et recette des
passkeys à faire) et `MOB-250` (recette sur iPhone à faire).

| Entrée | Défaut |
|---|---|
| `SEC-57` | Un jeton d'application peut poser le webhook d'une équipe, changer le rôle d'un membre, supprimer l'équipe ; les deux premiers survivent à la révocation de l'application |
| `SEC-56` | Le refresh token du site part aussi dans le corps JSON de chaque connexion |
| `SEC-58` | Le jeton de réinitialisation du mot de passe est cherché sans le site |
| `MOB-247` | Dans l'app, un rafraîchissement raté vide le jeton sans mettre à jour l'état : la personne reste « connectée » sans session |
| `API-272` | Le contrat et le README annoncent « 90 jours après le dernier usage », l'expiration est absolue |
| `SEC-59` | L'inscription envoie un e-mail à chaque appel, sans limite par adresse |
| `MOB-249` | L'app écrit `Accept-Language: fr` sur toute requête authentifiée, quelle que soit sa langue |
| `MOB-250` | Le refresh token de l'app survit à une désinstallation sur iOS |
| `SEC-60` | Une passkey ouvre la session sans que l'appareil ait vérifié la personne (décision du 2026-12-12 : l'exiger) |

Relevés aussi, relus dans le code, et laissés sans entrée :

- **Les liens `https` reçus par l'app sont journalisés en entier** (`_loggable`, `mobile/lib/main.dart`, ne masque
  que `pedalons://`), par `dart:developer`, et le routeur a `debugLogDiagnostics: true`. Ces journaux ne sortent que
  sous un débogueur ; à constater sur une app publiée avant d'en faire une entrée.
- **`passkeys/authentication-options` renvoie `allowCredentials` pour un e-mail** : corrigé sous `SEC-64`.

## 5. Mesures du 2026-12-12, production et staging (lecture seule)

| Question | Réponse |
|---|---|
| Combien de domaines, d'alias | Un domaine par environnement (`www.pedalons.fr`, `staging.pedalons.fr`), **aucun alias** |
| Passkeys | Production : 34, une par personne, sur 70 comptes ; 6 ont servi au moins une fois, 2 dans les trente derniers jours. Staging : aucune |
| Applications OAuth | Production : **une session vivante**, d'une personne, pour le client « Organisons », dernier usage le 2026-11-16 ; aucun code en attente. Staging : aucune |
| Compteurs appairés | 12 sessions Garmin et 5 Karoo vivantes ; ils ne lisent pas le jeton |
| Versions de l'app actives | 13 versions sur 14 installations, de `1.0.0` à `1.3.5` ; `MIN_SUPPORTED_APP_VERSION` n'est pas renseignée |
| CORS | `CORS_ORIGINS` est vide : même origine seulement (`API-202`) |
| Routage | Traefik n'envoie que `/api` au backend ; Caddy sert `www.pedalons.fr` et `staging.pedalons.fr`. `auth.pedalons.fr` existe déjà : c'est le relais Strava, sans rapport |

Ce que ces mesures règlent :

- **Lot 3 sans migration** : aucune passkey n'a pu être créée sur un alias. Le lot construit pour un usage qui n'existe
  pas encore ; décision du 2026-12-12 : il garde sa place, après le lot 2, pour être prêt avant le premier alias. Sa
  recette demande de créer
  un alias en staging (un nom de domaine, un bloc Caddy sur l'hôte).
- **La coupure nette du lot 2 ne touche qu'une session**, celle d'« Organisons ».
- **Le changement de `sub` (lot 1) n'a aucun lecteur à adapter.**
- **Rien de ce qui casse une ancienne app n'est acceptable** : presque chaque installation a sa version, et rien ne
  l'oblige à se mettre à jour. D'où le critère de `SEC-56` (l'en-tête `Origin`), et le fait que les endpoints
  `/api/auth/*` ne bougent dans aucun lot.

Ce qui reste ouvert : la répartition des 282 opérations par scope (le contrat compte bien 282 opérations, dont 145
sous `{teamSlug}`, 31 d'administration et 6 purges ; le partage entre `read`, `participate`, `content` et
`team_admin` se fixe en annotant).
