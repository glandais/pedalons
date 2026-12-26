# App Links

Ce document décrit comment un lien web `https://www.pedalons.fr/...` ouvre l'app mobile au lieu du navigateur.

## Source de vérité : `contracts/routes.yaml`

Toutes les routes d'UI — leurs variantes de langue, les plateformes concernées et leur éligibilité aux deep links — sont déclarées dans `contracts/routes.yaml`. Le script `scripts/generate-routes.mjs` régénère les fichiers plateforme à partir de ce YAML.

Exécution :

```bash
cd frontend
pnpm generate-routes
```

Fichiers générés / maintenus :

| Fichier | Rôle |
|---------|------|
| `frontend/src/config/paths.generated.ts` | Builders TypeScript typés (+ `pathVariants`, `LOCALES`) |
| `mobile/lib/config/paths.generated.dart` | Classe `Paths` + `PathVariants` (Dart) |
| `frontend/public/.well-known/apple-app-site-association` | iOS Universal Links — toutes les variantes de langue — et `webcredentials` (passkeys, voir [Passkeys](#passkeys)) |
| `mobile/android/app/src/main/AndroidManifest.xml` | Section `<intent-filter>` entre les marqueurs `BEGIN/END generated-deeplinks` |

Fichiers **non** générés mais nécessaires :

| Fichier | Rôle |
|---------|------|
| `frontend/src/config/paths.ts` | Re-export de `paths.generated.ts` (point d'import stable) |
| `frontend/src/config/locale-context.ts` | Lit la locale courante via `i18next` |
| `mobile/lib/config/paths.dart` | Re-export de `paths.generated.dart` |
| `mobile/lib/config/locale_context.dart` | Variable globale de locale, synchronisée depuis `context.locale.languageCode` dans `app.dart` |
| `frontend/src/config/routes.config.ts` | Déclaration des routes web avec `pathVariants.xxx()` |
| `mobile/lib/config/router.dart` | GoRouter — enregistre toutes les variantes via `_perLocale(...)` et `_buildTeamTrees()`, et déclare les hiérarchies de deep link (`_deepLinkHierarchies`) |
| `frontend/public/.well-known/assetlinks.json` | Associe le domaine au package Android (SHA256 fingerprint) — App Links et passkeys |
| `mobile/ios/Runner/Runner.entitlements` | Domaines associés iOS (`applinks:` et `webcredentials:`) |
| `mobile/lib/main.dart` | Deep link handler (package `app_links`) |

## Ajouter ou modifier une route

### 1. Éditer `contracts/routes.yaml`

```yaml
- id: ride
  path:
    en: /teams/{teamSlug}/rides/{rideSlug}
    fr: /equipes/{teamSlug}/sorties/{rideSlug}
  params:
    - teamSlug
    - rideSlug
  web: true
  mobile: true
  deeplink: true
```

Champs :
- `id` : identifiant unique camelCase, utilisé comme nom de builder (`paths.ride`, `Paths.ride`)
- `path` : map `locale → template`. `{name}` pour les paramètres.
- `params` : liste de noms de paramètres. Chaque nom doit apparaître comme `{name}` dans toutes les locales.
- `web` / `mobile` : émettre un builder dans `paths.generated.ts` / `paths.generated.dart` (défauts : `web: true`, `mobile: false`)
- `mobileName` (optionnel) : nom de méthode Dart différent de `id` (ex. `ads` → `Paths.teamAds`)
- `appParent` : l'id d'un écran de l'app, pour une page du site **sans écran propre** qui est un lien d'app (`web: true`, `mobile: false`, `deeplink: true`) — les cartes plein écran d'une sortie, d'un groupe, d'une étape, d'un parcours et de la bibliothèque de parcours d'une équipe (`/carte`, `/map`). L'AASA et le manifeste les revendiquent (pas de `NOT`), et l'app les ouvre sur la fiche parente, qui montre la même carte : le générateur émet `webPageParents` dans `paths.generated.dart` (regex → chemin parent), lu par `appLocationFor` (`link_launcher.dart`) dans `openDeepLink` et `internalLocationFor`. Le parent doit être un écran de l'app et ses paramètres un sous-ensemble de ceux de la page
- `appScreen` : `false` pour une page **du site** que l'app ouvre dans le navigateur de l'appareil (`openWebPage`) sans en avoir l'écran — aujourd'hui la page d'assistance (`support`), qu'ouvre le lien de contact d'une équipe pleine. L'administration d'équipe, qui s'ouvrait ainsi sur le site (ledger `MOB-54`), est entièrement dans l'app : créer et modifier une sortie depuis `MOB-80`, les modèles de sortie depuis `MOB-78`, les parcours depuis `MOB-79`, les publications depuis `MOB-164`, les voyages depuis `MOB-162`, créer une équipe (`teamsNew`) et le hub « Gestion de l'équipe » (`teamAdmin`) depuis `MOB-165`, et sous le hub les paramètres de l'équipe (`teamSettings`) depuis `MOB-166`, la gestion des membres (`teamAdminMembers` ; `?invite=1` y ouvre la feuille d'invitation) depuis `MOB-167`, les lieux (`teamAdminPlaces`) et la file de signalements (`teamAdminReports`, où mène la notification `CONTENT_REPORTED`) depuis `MOB-168`, les tags (`teamAdminTags` ; `?type=` y ouvre un type de contenu) et les pages de l'équipe (`teamAdminPages`, avec l'éditeur d'une page, `teamAdminPageNew` et `teamAdminPageEdit`, sous leur liste) depuis `MOB-169`. Exige `web: true` et `mobile: true`, interdit `deeplink: true`. Le builder Dart est émis comme les autres, et son nom rejoint le `webOnlyRouteIds` de `paths.generated.dart` (`features` et `support`) : `link_launcher_test.dart` exige que toute entrée de `PathVariants` soit soit un motif interne (`internalRouteTemplates`), soit dans cet ensemble. Une adresse du site ouverte depuis l'app passe par là plutôt que d'être écrite à la main : un renommage côté web la suit (défaut `true`)
- `deeplink` : inclure dans AASA + AndroidManifest (défaut `false`)
- `webFallback` : pour un deeplink `web: false`, l'`id` de la route web vers laquelle un navigateur est redirigé (sans l'app, le lien universel aboutit sur le web et ne doit pas finir en 404). Ses paramètres doivent être un sous-ensemble de ceux de la route.

### 2. Régénérer

```bash
cd frontend && pnpm generate-routes
```

Le générateur :
- Émet des builders locale-aware : `paths.ride(a, b)` retourne l'URL dans la locale courante (`getCurrentLocale()`).
- Émet `pathVariants.ride(a, b)` retournant `{en: '...', fr: '...'}` pour enregistrer toutes les variantes dans les routeurs.
- Agrège et déduplique les patterns dans AASA et AndroidManifest (`*` pour iOS, `.*` pour Android).
- Place en tête de l'AASA une entrée `NOT …` pour chaque page du site **sans écran dans l'app** (`web: true`, ni `deeplink` ni écran mobile) qu'un joker de deeplink capterait : `*` traverse les `/`, et `/equipes/*` revendique toute l'équipe. Sans elles, iOS rendrait à l'app la page que `openWebPage` confie au navigateur (ledger `MOB-58`). Le générateur échoue si une exclusion couvrait le chemin d'un deeplink. La même liste est émise dans `paths.generated.dart` (`sitePagePathPatterns`) : le manifeste Android ne sait pas exclure (avant l'API 35), donc l'app reçoit ces liens et `openDeepLink` les passe au navigateur (ledger `MOB-59`) ; `openWebPage` nomme le navigateur dans `MainActivity` pour ne pas se les renvoyer.
- Les pages du site seul sont aujourd'hui le programme de sorties et les sept pages des paramètres d'équipe (ledger `WEB-414`). Ces dernières n'ont pas d'`appParent: teamSettings` : une app iPhone déjà installée recevrait un chemin qu'elle ne connaît pas et afficherait « page introuvable » ; laissées de côté, elles sont exclues par l'AASA (`NOT …`). Limite connue : une app **Android** déjà installée revendique `/equipes/.*` et affiche « page introuvable » pour ces sept adresses tant qu'elle n'est pas mise à jour.

### 3. Câbler la page dans les routeurs

**Web** — Ajouter une entrée dans `frontend/src/config/routes.config.ts` :

```ts
{
  id: 'ride-detail',
  paths: pathVariants.ride(':teamSlug', ':rideSlug'),
  component: RideDetailPage,
  auth: 'public',
  parentId: 'team-detail',
  breadcrumb: { type: 'dynamic', entity: 'ride' },
}
```

`buildRoutes()` (`RouteGenerator.tsx`) produit un `RouteObject` React Router par variante unique.

**Mobile** — Ajouter une `GoRoute` dans `mobile/lib/config/router.dart` :

- Pour une route plate : `..._perLocale(PathVariants.xxx(), (ctx, st) => MyPage())`
- Pour une route d'équipe : l'ajouter dans `_teamTree(locale)` en dérivant le segment relatif via `_underTeam(PathVariants.xxx(':teamSlug', ...), locale, teamBase)`

### 4. Vérifier

```bash
# Frontend
cd frontend && pnpm typecheck && pnpm lint && pnpm build

# Mobile
cd mobile && flutter analyze

# Android App Links
curl -s https://www.pedalons.fr/.well-known/assetlinks.json | jq .
adb shell pm get-app-links fr.pedalons.mobile
adb shell am start -a android.intent.action.VIEW \
  -d "https://www.pedalons.fr/teams/mon-equipe/rides/sortie" fr.pedalons.mobile

# iOS Universal Links
curl -s https://www.pedalons.fr/.well-known/apple-app-site-association | jq .
# Sur device : Réglages > Développeur > Universal Links > Diagnostics
```

## Multi-locale

Une URL dans n'importe quelle langue supportée (`en`, `fr`) est reconnue par l'app et par le deep linking. Les URLs **générées** par `Paths.xxx()` / `paths.xxx()` utilisent la locale courante de l'utilisateur :

- Frontend : locale de la requête en SSR, sinon `i18next.resolvedLanguage` (détecteur navigateur + préférence utilisateur), sinon `DEFAULT_LOCALE`
- Mobile : `context.locale.languageCode` propagé dans `locale_context.dart` par `PedalonsApp.build()`

Donc un user FR partage `/equipes/mon-club/sorties/balade-dimanche` ; un user EN reçoit le lien, l'OS ouvre l'app (AASA/manifest acceptent la variante FR), GoRouter/React Router la matche et affiche la bonne page.

## Deep link handler mobile

`mobile/lib/main.dart` utilise le package `app_links` :
- Au lancement : `appLinks.getInitialLink()` remplit `initialDeepLinkProvider`.
- En cours d'exécution : `appLinks.uriLinkStream` émet chaque lien reçu — **y compris le lien de
  lancement**, rejoué au démarrage.

Les deux sources convergent vers `_requestOpen()`, qui ne garde que la dernière cible et attend que
l'app soit navigable avant d'ouvrir :

1. **auth initialisée** — `app.dart` affiche son écran de chargement tant que ce n'est pas le cas,
   donc `MaterialApp.router` n'est pas monté (sans timeout : restaurer une session peut demander un
   aller-retour réseau) ;
2. **router monté** — `GoRouter.push` empile sur `routerDelegate.currentConfiguration`, vide tant
   que le `Router` n'a pas parsé sa première route. Pousser avant écrase silencieusement les
   ancêtres et laisse une pile à une seule entrée, sans retour possible.

Ensuite `ancestorsForDeepLink()` (dans `router.dart`) fournit les ancêtres à empiler sous la cible :
`go(premier ancêtre)` puis `push(...)` jusqu'à la page visée. Une page légale ouverte depuis la fiche
Play Store obtient ainsi Accueil → Confidentialité ; une sortie obtient Équipes → équipe → sortie.
Les routes qui portent déjà leur navigation (accueil, onglets du shell principal, pages d'auth) n'ont
pas d'ancêtre et sont ouvertes par un simple `go()`.

Deux règles à ne pas casser :

- **Le `GoRouter` est construit une seule fois** — `routerProvider` n'observe pas l'état d'auth, les
  changements passent par `refreshListenable`. Le recréer réinitialise la pile depuis
  `initialLocation` et efface la hiérarchie reconstruite.
- **Une chaîne d'ancêtres n'empile pas deux onglets du shell principal** — go_router les fusionne en
  un seul shell dont l'état reste sur le premier, et le mauvais onglet resterait surligné. Les
  chaînes d'équipe partent donc de l'onglet Équipes, pas de l'accueil.

**Une saisie en cours n'est pas jetée sans demander** (ledger `MOB-294`) : avant de remplacer la pile, `openDeepLink` interroge
`UnsavedForms` (`core/utils/unsaved_forms.dart`). Un éditeur modifié pose « Abandonner les modifications ? » ; refuser ignore le lien.
Pendant un enregistrement, le lien attend sa fin.

Une nouvelle route deeplinkable hors shell doit déclarer sa hiérarchie dans `_deepLinkHierarchies`
(couvert par `mobile/test/deep_link_hierarchy_test.dart`).

Un lien `rideGroup` vers une sortie à zéro ou un groupe n'a rien à ouvrir : le web répond par
une redirection **302** vers la sortie (`dataRedirect`, query string gardé), le mobile remplace la
page du groupe par le détail de la sortie sans entrée d'historique (ledger `WEB-79`, `MOB-69`).
Jamais de 301 : un deuxième groupe ajouté plus tard refait de l'URL une vraie adresse de groupe. Sur le web, dès deux groupes, cette adresse ouvre la page de la sortie sur ce groupe (ledger `WEB-310`) ; elle n'a plus de page à elle.

### Le schéma `pedalons://`

Un seul lien l'emploie : `pedalons://gps/callback`, par lequel le navigateur rouvre l'app après
l'autorisation d'un service GPS (ledger `SEC-47`). Un lien `https` n'y suffit pas : sur iOS, une
navigation qui reste sur le même domaine ne quitte pas Safari. Il est écrit par `GpsAppReturn.java`,
déclaré dans `AndroidManifest.xml` et `Info.plist` (hors des sections générées) et lu par
`gps_oauth_return.dart`. `_DeepLinkHandler` écarte ce schéma du routeur : il n'ouvre jamais de page.

## Passkeys

Les passkeys natives reposent sur les mêmes fichiers `.well-known` que les App Links : l'OS vérifie
que l'app a le droit d'utiliser les identifiants du domaine (le Relying Party ID, `www.pedalons.fr`,
défini par `WEBAUTHN_RP_ID` dans `mobile/lib/config/app_config.dart`).

- **iOS** — `webcredentials:www.pedalons.fr` dans `Runner.entitlements`, et un bloc `webcredentials`
  dans l'AASA, émis par `generate-routes` avec le même App ID que `applinks`.
- **Android** — la relation `delegate_permission/common.get_login_creds` dans `assetlinks.json`, à
  côté de `handle_all_urls`, avec les mêmes empreintes.

Les deux fichiers sont servis par le frontend (`frontend/server.js`, qui force `application/json`
pour l'AASA), pas par le backend.

Contraintes des deux plateformes sur ces fichiers :

- HTTPS, au chemin exact, **sans redirection**, sans authentification ;
- `Content-Type: application/json` ;
- Apple passe par son CDN, qui met en cache l'AASA **jusqu'à 24 h** : un changement n'est pas vu tout
  de suite par les appareils.

Dépannage :

- **iOS, passkeys ou domaines associés non validés** : le cache CDN d'Apple peut se contourner en
  développement avec le suffixe `?mode=developer` sur l'entrée des entitlements
  (`webcredentials:www.pedalons.fr?mode=developer`, mode développeur activé sur l'appareil) ;
  `swcutil` sur macOS aide à diagnostiquer. Tester sur un appareil réel, le simulateur a des limites.
- **Android, « credential not found »** : vérifier que `assetlinks.json` répond et que l'empreinte
  correspond à la clé qui a signé l'APK installé — un build debug est signé par la clé debug, dont
  l'empreinte doit alors figurer aussi dans `assetlinks.json` à côté de la release ; outil de vérification :
  [Asset Links Tool](https://developers.google.com/digital-asset-links/tools/generator).

## Références

- [Android App Links](https://developer.android.com/training/app-links)
- [iOS Universal Links](https://developer.apple.com/documentation/bundleresources/applinks)
- [Apple : Supporting Associated Domains](https://developer.apple.com/documentation/xcode/supporting-associated-domains)
- [Apple : Supporting Passkeys](https://developer.apple.com/documentation/authenticationservices/public-private_key_authentication/supporting_passkeys)
- [Google : Digital Asset Links](https://developers.google.com/digital-asset-links)
- [Google : Passkeys sur Android (Credential Manager)](https://developer.android.com/identity/sign-in/credential-manager)

### Empreintes de signature Android

```bash
# Debug
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android

# Release
keytool -list -v -keystore <release-keystore> -alias <alias>
```

Le SHA256 doit correspondre à ce que déclare `frontend/public/.well-known/assetlinks.json`.

Avec **Play App Signing**, Google re-signe l'app publiée avec sa propre clé : l'empreinte à déclarer
pour les installations depuis le Play Store est celle de Play Console → l'app → Configuration →
Signature de l'application (« Certificat de la clé de signature de l'application »), pas celle du
keystore d'upload.

`assetlinks.json` déclare donc **deux** empreintes : celle de Play (`18:A9:…`) et celle de l'APK hors
Play (`26:24:…`), signé sur GitHub avec la clé Karoo par `.github/workflows/mobile-release.yml`
(ledger `MOB-72`). Retirer la seconde casse les liens profonds et les passkeys de toutes les
installations par APK.
