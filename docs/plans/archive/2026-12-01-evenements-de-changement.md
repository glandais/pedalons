# Un événement de changement unique, poussé aux clients

> **Archivé le 18 décembre 2026.** Exécuté, recettes closes le 8 décembre 2026 — `MOB-209`, `API-242`, `API-243`, `OPS-74`, `WEB-248`, `MOB-210`.

Plan du 2026-12-01, décidé le même jour (§4). Lots 0 (`MOB-209`), 1 (`API-242`) et 2 (`API-243`, contrat
`16.20.0`) livrés le même jour, avec les écarts notés aux entrées ; recette derrière Traefik `OPS-74` ;
lots 3 (`WEB-248`) et 4 (`MOB-210`) codés le même jour, e2e, Patrol et recettes à faire. Point de départ : la lecture du code du même jour sur la
façon dont le site et l'app apprennent qu'un calcul asynchrone (météo, altitude HD) est fini, et sur
ce qui se passe quand le parcours d'une sortie ou d'un voyage change. Ledger `API-242`, `API-243`,
`WEB-248`, `MOB-209`, `MOB-210`.

## 1. Constat

Aucun client n'est prévenu : il n'y a ni SSE, ni websocket, ni push de données pour la météo ou
l'altitude. Chaque écran relit à intervalle fixe tant qu'un statut dit « en cours », puis abandonne.

| Calcul | Signal dans le DTO | Site | App |
|---|---|---|---|
| Météo d'une sortie ou d'un voyage (`WEB-243`, `MOB-208`) | `UNAVAILABLE` global ou sur une partie | `useWeatherRefetchInterval` : 15 s, 3 min depuis la première lecture en attente | `rereadWhileArriving` : 15 s, 12 relectures |
| Météo d'un aperçu GPX | `UNAVAILABLE` ou `STALE` | 15 s, 3 min depuis l'ouverture de la page | `WeatherArrivalPoller`, idem |
| Altitude HD (`WEB-102`) | `elevationState == PENDING` | `useElevationRefetchInterval` : 30 s, 15 min | `ElevationRefreshPoller` : 30 s, 15 min |

Côté backend, les conséquences d'une écriture sont appelées à la main par chaque service :
`RideService.planWeatherNow`, `TripService.planWeatherNow`, `GpxPreviewService.wakeWeatherFetch`,
`ElevationRefreshService.planWeatherOfUsers` / `planWeatherOf`, `ThumbnailService.refresh…Thumbnails`,
`PublicationEndCalculator.refreshUsersOf`.

### Les manques relevés

Deux familles. Les uns sont des oublis du backend, qu'aucun mécanisme côté client ne corrige ; les
autres viennent de ce que les clients devinent, écran par écran, quand relire.

**Le backend oublie des dépendances.**

1. **Modifier le tracé d'un parcours ne replanifie pas la météo** des sorties et voyages qui
   l'utilisent : `RouteService.updateRoute` appelle `refreshUsersOf` (heures de fin) mais rien côté
   météo. Pour l'offre Essentielle, les nouvelles portions restent `UNAVAILABLE` jusqu'au passage du
   planificateur (5 min au plus). Pour l'offre Illimitée, la replanification attend l'écriture HD
   (`ElevationRefreshService.write`) : si le calcul HD échoue, est réaligné ou se fait en synchrone,
   elle attend aussi le passage de 5 min.
2. **La publication programmée saute la voie rapide** : `PublicationPublishScheduler.autoPublishPublications`
   ne planifie aucune météo. Une sortie Illimitée publiée à son heure programmée attend le passage
   de 5 min, comme une Essentielle.
3. **Les vignettes des sorties et voyages ne suivent pas leur parcours** : `ThumbnailService.rideInput`
   compare les identifiants des tracés, mais seulement quand on enregistre la sortie elle-même.
   Modifier le parcours redessine la vignette du parcours, pas celles des sorties qui l'utilisent.

**Les clients ne savent pas que l'état a changé.**

4. **App : le compteur de relectures de la météo n'est jamais remis à zéro**
   (`weather_rearrival.dart`, `window.rereads++` sans remise à zéro). On modifie une sortie dont le
   détail est resté ouvert : si les 12 relectures sont déjà consommées, une météo `UNAVAILABLE` n'est
   plus jamais relue automatiquement.
5. **Une modification de parcours ne rafraîchit pas les sorties qui l'utilisent.** App :
   `notifyRouteChanged` n'invalide ni la météo ni le détail de ces sorties. Les deux clients : une
   météo déjà `OK` ou `STALE` n'est jamais relue (son ETag change pourtant), et le site abandonne au
   bout de 3 min.
6. **L'altitude HD n'est pas relue partout.**
   - Site : les formulaires, les cartes de parcours du détail d'une sortie (`useRoutesBulk`), le
     détail d'un voyage, la carte plein écran d'une étape.
   - App : le détail d'une étape, les géométries d'une sortie (`rideRouteGeometriesProvider` ne relit
     que si la liste des parcours change).

   La distance et le D+ y restent ceux du profil rapide.
7. **Aperçu GPX** : ses 3 min partent de l'ouverture de la page, donc une page laissée ouverte plus
   longtemps ne relit plus rien jusqu'à « Réessayer ».

## 2. Proposition

Deux mécanismes, le second construit sur le premier.

### 2.1 Mécanisme A : un événement de changement dans le backend (`API-242`)

Chaque écriture qui change ce qu'un client affiche ou ce qu'un calcul consomme émet, **dans sa
transaction**, un événement :

```java
record ContentChange(
    long domainId, Long teamId, Long ownerUserId, // équipe, ou propriétaire d'un aperçu
    ChangeType type, long id, String slug,        // ROUTE, RIDE, TRIP, STAGE, PREVIEW
    Set<ChangeNature> natures)                    // TRACK, SCHEDULE, STATUS, ELEVATION_HD,
                                                  // WEATHER, THUMBNAIL, DELETED
```

Il est émis par `ContentChanges.emit(...)`, qui le remet aux observateurs CDI et le poussera en
`pg_notify` au lot 2 (§2.2). Rien ne part si la transaction est annulée.

**Livré (`API-242`), écarts à ce qui précède :**
- les observateurs sont des `@Observes` **ordinaires**, exécutés dans la transaction de l'émetteur, et
  non `AFTER_SUCCESS`. `WeatherDemandWake` enregistre lui-même son travail pour après la validation et
  ne fait rien hors d'une transaction active, et la remise en rattrapage des vignettes est une
  écriture qui appartient à la transaction ;
- le lot 1 porte `type`, `id` et `natures` seulement ; domaine, équipe et slug viendront avec le lot 2 ;
- les natures livrées sont `CREATED`, `EDITED`, `STATUS`, `TRACK`, `ELEVATION_HD`, `DELETED`,
  `RESTORED` ; `WEATHER` et `THUMBNAIL` viendront avec le lot 2 ;
- l'écriture HD n'émet que `ELEVATION_HD` : elle ne change pas la trace 2D (`API-149`), donc les
  vignettes ne sont remises en rattrapage qu'une fois, par le `TRACK` de l'enregistrement du parcours ;
- `UserThumbnailsObserver` ne réagit qu'à `TRACK` : le dessin ignore le drapeau `deleted` du parcours,
  donc `DELETED` et `RESTORED` coûteraient un redessin identique de toutes les sorties passées ;
- `GpxPreviewService` n'émet rien encore (lot 2) ; la suppression d'un parcours par la migration
  biketeam et celle d'une sortie, d'un voyage ou d'un parcours par la modération émettent `DELETED`.

**Émetteurs** (un appel à la place des appels dispersés d'aujourd'hui) :

| Écriture | Événement |
|---|---|
| `RouteService` : création, `updateRoute` avec un nouveau tracé, suppression, restauration | `ROUTE` + `TRACK` / `DELETED` |
| `ElevationRefreshService.write` / `writePreview` | `ROUTE` ou `PREVIEW` + `ELEVATION_HD` (+ `TRACK` si la distance change) |
| `RideService` / `TripService` : création, modification, changement de statut, suppression | `RIDE` / `TRIP` + `SCHEDULE`, `TRACK`, `STATUS` selon le cas |
| `PublicationPublishScheduler.autoPublishPublications` | `RIDE` / `TRIP` + `STATUS` (manque 2) |
| `GpxPreviewService` : création, modification, départ daté | `PREVIEW` + `TRACK` / `SCHEDULE` |
| `WeatherFetchWorker`, après un tour qui a stocké des cellules | `RIDE` / `TRIP` / `PREVIEW` + `WEATHER` pour les objets qui demandaient ces cellules (§2.3) |
| `ThumbnailService` / `ThumbnailBackfill`, après avoir dessiné | `… + THUMBNAIL` |

**Observateurs**, un par conséquence et non par service émetteur :

- **`WeatherReplanObserver`**. Un `RIDE` / `TRIP` publié (`STATUS`, `SCHEDULE`, `TRACK`) est
  replanifié tout de suite si `PlanLimits.immediateWeather` le permet ; c'est le code actuel de
  `planWeatherNow`, déplacé. Un `ROUTE` + `TRACK` ou `ELEVATION_HD` étend la replanification aux
  sorties et voyages qui l'utilisent (`PublicationEndCalculator.usersIdsOf`), **sans attendre la HD**
  pour l'Illimitée (manque 1). La porte reste `PlanLimits`. Le travail se fait sur un thread virtuel
  après la validation, comme aujourd'hui dans `WeatherDemandWake`, qui devient l'exécuteur de cet
  observateur.
- **`UserThumbnailsObserver`**. Un `ROUTE` + `TRACK` remet à `null` le `thumbnail_version` des
  sorties et voyages qui l'utilisent. `ThumbnailBackfill` les redessine alors à son rythme (déjà
  protégé contre les déploiements progressifs, avec un délai `QUIET` après la dernière écriture),
  et rien n'est dessiné dans la transaction du parcours (manque 3). À vérifier au lot 1 :
  `ThumbnailBackfill.claim` doit retenir un `thumbnail_version` nul sur une entité qui a ses deux
  vignettes, ce que la javadoc indique.
- `PublicationEndCalculator.refreshUsersOf` reste un appel direct et synchrone : l'heure de fin doit
  être juste dans la réponse même. Ce n'est pas une conséquence asynchrone.

Le lot 1 ne change aucun contrat d'API et ne contient aucune migration. Il règle à lui seul les
manques 1, 2 et 3.

### 2.2 Mécanisme B : un canal d'invalidation vers les clients (`API-243`, `WEB-248`, `MOB-210`)

**Transport : `LISTEN/NOTIFY` de Postgres, puis SSE.**

- `ContentChanges.emit` fait un `select pg_notify('pedalons_changes', :json)` dans la transaction.
  Postgres ne livre une notification **qu'à la validation**, et à toutes les JVM qui écoutent. Cela
  règle le déploiement progressif : pendant environ une minute, l'ancien et le nouveau backend
  tournent ensemble, et le worker HD ou météo de l'un écrit pendant que l'autre tient les
  connexions. Aucune infrastructure n'est ajoutée. La charge utile tient sous la limite de 8000
  octets : identifiants, slug, natures.
- Chaque backend garde **une** connexion dédiée en `LISTEN`, hors du pool, et diffuse aux flux SSE
  qu'il tient. Il se reconnecte s'il la perd.
- `GET /api/me/changes` répond en `text/event-stream`. Un battement est envoyé toutes les 25 s pour
  les proxys, et chaque événement porte un `id` croissant par backend. L'endpoint est réservé à une
  personne connectée : les visiteurs anonymes et le rendu côté serveur gardent le comportement
  d'aujourd'hui.

**Qui reçoit quoi.** Un événement d'équipe va aux connexions des membres de cette équipe et aux
administrateurs de la plateforme. Un événement d'aperçu va à son seul propriétaire. Les équipes de
chaque connexion sont lues à son ouverture et relues quand on reçoit un événement d'adhésion ;
`UserTeam` émet donc aussi un `TEAM` + `MEMBERSHIP`.

L'événement n'est qu'un **signal** : `{type, team, slug, id, natures}`, sans nom, sans contenu ni
auteur. Le client relit avec son authentification habituelle. Cela préserve les règles
« aucun nom de membre aux non-membres » et l'isolation par domaine, et une équipe privée ne diffuse
rien hors de ses membres.

Quelqu'un qui consulte une sortie publique d'une autre équipe ne reçoit rien (ci-dessous).

**Clients.**

- **Site** (`WEB-248`). La requête SSE passe par `fetch` en flux et non par `EventSource`, qui ne
  sait pas envoyer l'en-tête `Authorization` : le jeton est en mémoire (`axiosInstance.ts`). Un
  `ChangeStreamProvider` est placé dans `AppProviders`, côté client seulement.
  - La connexion se ferme quand l'onglet est caché et se rouvre quand il redevient visible. Elle se
    relance après un rafraîchissement du jeton, avec un délai croissant et aléatoire, pour éviter
    l'afflux de reconnexions après un déploiement face au `ratelimit-api` de Traefik.
  - La traduction d'un événement en clés de requête se trouve dans une table unique,
    `lib/changeInvalidation.ts`, qui réutilise `invalidateRouteQueries`, `invalidateRideWeather` et
    `invalidateTripWeather`.
  - À chaque (re)connexion, le client invalide toutes les requêtes « calculées » (météo, parcours,
    aperçus) : on a pu manquer des événements.
- **App** (`MOB-210`). Même principe, sur le flux de `dio`, au premier plan seulement : déconnexion
  à `paused`, reconnexion et invalidation à `resumed`.
  - La table de traduction réutilise `notifyRideChanged`, `notifyTripChanged` et
    `notifyRouteChanged`, qui prennent aujourd'hui un `WidgetRef` et doivent donc accepter un `Ref`.
  - Les écrans qui ne relisent rien aujourd'hui (détail d'une étape, géométries d'une sortie) n'ont
    rien de propre à ajouter : l'invalidation du parcours suffit, une fois `rideRouteGeometriesProvider`
    invalidable par slug.
- **Les relectures périodiques sont supprimées** (décision du 2026-12-01) :
  `useWeatherRefetchInterval`, `useElevationRefetchInterval`, la relecture de l'outil GPX,
  `rereadWhileArriving`, `WeatherArrivalPoller` et `ElevationRefreshPoller` partent avec leurs tests
  dans les lots 3 et 4.
  - Une coupure du flux est couverte par l'invalidation des requêtes calculées à la reconnexion.
  - Les visiteurs anonymes, les personnes d'une autre équipe et le rendu côté serveur ne voient plus
    arriver une météo ou une HD en cours : il leur reste « Réessayer » (`WeatherStatusNotice`, les
    boutons de l'app), le tirer-pour-rafraîchir et le rechargement. C'est accepté : la page qui
    attend un calcul est, dans l'immense majorité des cas, celle d'une personne de l'équipe qui
    vient d'enregistrer.

Le lot B règle les manques 4 à 7.

### 2.3 La météo récupérée : qui la demandait

`weather_cells` ne garde aucun lien vers les objets. Pour émettre un `WEATHER` par sortie, voyage ou
aperçu après un tour de `WeatherFetchWorker`, le planificateur tient en mémoire un index
`CellKey → {objets}`. Il le reconstruit à chaque passage (`plan(now)`, toutes les 5 min) et le
complète à chaque `request…`. Le worker y cherche les cellules qu'il vient de stocker et émet un
événement par objet, regroupé par tour.

L'index est propre à chaque JVM et approximatif pendant un déploiement. Cela suffit pour un signal :
une perte est rattrapée par l'invalidation à la reconnexion, ou par « Réessayer ».
L'alternative, une table `weather_cell_demand`, n'est retenue que si l'index se révèle insuffisant
en recette.

## 3. Hors du mécanisme global

- **Manque 4, correctif immédiat** (`MOB-209`) : remettre le compteur à zéro quand la météo cesse
  d'être en attente, et à chaque `notifyRideChanged` / `notifyTripChanged`. Il est provisoire : il
  sert jusqu'au lot 4, qui supprime les relectures avec lui. Décidé de le livrer quand même, pour
  le coût d'un correctif XS.
- **Point de départ du formulaire d'une sortie** (`useDepartureWeather`) : ses relectures après 3,
  8 et 20 s suffisent depuis `API-239`. Il n'entre pas dans le canal : un point n'est pas un objet.

## 4. Décisions du 2026-12-01

| Question | Décidé |
|---|---|
| Diffusion entre backends | `LISTEN/NOTIFY`, transactionnel, sans infrastructure ajoutée |
| Transport vers les clients | SSE sur `fetch` en flux (site) et sur `dio` (app) ; pas de websocket, le canal ne va que du serveur aux clients |
| Qui reçoit | les membres de l'équipe et les administrateurs de la plateforme ; le propriétaire pour un aperçu ; personne d'anonyme |
| Index météo | en mémoire dans le planificateur (§2.3) |
| Vignettes des sorties après un changement de parcours | par le rattrapage (`thumbnail_version` remis à `null`), pas dans la transaction |
| Relectures périodiques actuelles | **supprimées** aux lots 3 et 4 ; « Réessayer », le tirer-pour-rafraîchir et l'invalidation à la reconnexion restent |
| `MOB-209` | livré quand même, provisoire jusqu'au lot 4 |

## 5. Points à vérifier en exploitation

- **Traefik** : vérifier que les `respondingTimeouts` du point d'entrée de la pile partagée ne
  coupent pas une réponse longue, et que rien ne met `text/event-stream` en tampon.
  `quarkus.http.compress-media-types` ne contient pas `text/event-stream`, donc le flux n'est pas
  compressé ; à garder ainsi.
- **Arrêt d'un backend** : un déploiement coupe ses flux, et les clients se reconnectent sur l'autre
  avec un délai aléatoire. La séquence d'arrêt (`OPS-25`) ne doit pas attendre la fin de flux qui ne
  finissent jamais : il faut les fermer explicitement à `ShutdownEvent`.
- **Charge** : une connexion par onglet visible et par app au premier plan. À l'échelle actuelle
  (quelques centaines de personnes actives), c'est négligeable pour un backend qui a des threads
  virtuels.

## 6. Lots et ordre

| Lot | Contenu | Ledger | Taille | Contrat |
|---|---|---|---|---|
| 0 | Compteur de relectures de l'app (manque 4) | `MOB-209` | XS | — |
| 1 | `ContentChange`, émetteurs, `WeatherReplanObserver`, `UserThumbnailsObserver` (manques 1 à 3) | `API-242` | M | — |
| 2 | `pg_notify`, connexion `LISTEN`, `GET /api/me/changes`, filtrage par équipe, index météo et événements `WEATHER` | `API-243` | M | mineur : un endpoint et un `ChangeEventDto` |
| 3 | Site : `ChangeStreamProvider`, table d'invalidation, suppression des relectures | `WEB-248` | M | — |
| 4 | App : flux, cycle de vie, table d'invalidation, suppression des relectures | `MOB-210` | M | — |

Les lots 0 et 1 sont indépendants et peuvent partir tout de suite. Le lot 2 suppose le lot 1, et les
lots 3 et 4 supposent le lot 2.

**Tests.**

- Lot 1 : un test par émetteur, avec `@InjectSpy` sur les observateurs. Il faut notamment montrer
  qu'une modification de parcours replanifie la météo d'une sortie Illimitée publiée sans attendre
  la HD, et qu'une publication programmée la replanifie.
- Lot 2 : un test de l'endpoint SSE (l'événement d'une équipe arrive à un de ses membres, pas à un
  membre d'une autre équipe ni à une personne anonyme) et un test de la notification après
  validation (rien en cas d'annulation).
- Lots 3 et 4 : tests unitaires de la table d'invalidation. En e2e web, modifier un parcours dans
  un onglet doit faire bouger le détail de la sortie dans un autre onglet.
