# Étendre le coupe-file de l'offre Illimitée à la météo — étude

> **Archivé le 18 décembre 2026.** Exécuté, recette close le 7 décembre 2026 — `API-239`, `API-240`, `API-241`, `WEB-243`, `MOB-208`.

Étude du 2026-12-01, exécutée depuis. Point de départ : le coupe-file `API-236` (RG-45 de
[OFFRES.md](../../OFFRES.md)) fait démarrer le rattrapage HD dès l'enregistrement pour l'offre
Illimitée. La météo n'en a pas l'équivalent : aucune ligne de `service/weather/` ne lit l'offre.

## 1. Le chemin d'une prévision aujourd'hui

Deux tâches planifiées, un cache global partagé par tous les domaines (`weather_cells`, sans
équipe ni offre) :

| Étape | Code | Cadence |
|---|---|---|
| **Planifier** : quelles cellules faut-il, pour quel passage | `WeatherPlanner.tick` → `plan(now)` → `upsertDemand` | toutes les **5 min** |
| **Récupérer** : appeler Open-Meteo pour les cellules échues, passage le plus proche d'abord | `WeatherFetchWorker.tick` → `fetchDue()` (`findDueIdsSkipLocked`, bail, appel, stockage) | toutes les **1 min**, 10 tours de 100 au plus |
| **Lire** | `RideWeatherService`, `TripWeatherService`, `PointWeatherService` : cache seul, jamais d'appel | à la demande |

Les raccourcis existants, **identiques quelle que soit l'offre** :

| Objet | Planification à l'enregistrement | Récupération | Ce que fait le client |
|---|---|---|---|
| **Sortie** (`RideService.createRide` / `updateRide` / `updateStatus`) | **aucune** : attend le passage suivant du planificateur | tick suivant | page de détail : pas d'interrogation répétée, `UNAVAILABLE` propose « réessayer » |
| **Voyage et étapes** (`TripService.createTrip` / `updateTrip` / `updateStatus`) | **aucune** | tick suivant | idem |
| **Aperçu GPX daté** | oui, `WeatherPlanner.requestPreview` après la validation (`GpxPreviewService` l. 353 et 727) | tick suivant | interroge toutes les 15 s pendant 3 min (`useGpxPreviewWeather`) |
| **Point de départ du formulaire** (`GET …/weather/departure`, `API-232`) | oui, `requestPoint` à la lecture si la cellule manque ou est périmée | tick suivant | relit après 3, 8 et 20 s, puis abandonne (`UNAVAILABLE_REREAD_DELAYS_MS`) |

Délai avant la première prévision d'une sortie qui vient d'être publiée : **jusqu'à environ 6 min**
(5 min de planification et 1 min de récupération), pour toutes les offres. Pour un aperçu : jusqu'à 1 min.

### Mesures en production (lecture seule, 2026-12-01)

- `weather_cells` : 60 cellules, 18 demandées sur les 20 dernières minutes, 23 récupérées en 24 h,
  aucune en échec. Budget configuré : 5 000 appels par jour, 4 500 par heure, 500 par minute. La
  marge est d'environ **×200** : **le budget n'est pas une contrainte**, il n'y a jamais de file
  d'attente côté récupération.
- 11 équipes, **toutes Illimitées** : aujourd'hui, tout coupe-file profite à tout le monde.
- Sorties publiées créées dans les 60 derniers jours : 455, dont 50 (11 %) à moins de 7 jours du
  départ et 9 (2 %) à moins de 24 h. Les autres entrent dans l'horizon de 7 jours avec le temps :
  personne n'attend alors la prévision. **Le gain ne porte donc que sur une sortie publiée ou
  modifiée dans les 7 jours qui précèdent son départ**, et sur les aperçus datés.

Conséquence : contrairement à l'altitude HD (`API-236`), où il fallait ménager IGN (20 requêtes par
seconde), un coupe-file météo ne sert pas à **ordonner** une file saturée. Il sert à **supprimer
l'attente des ticks**. Une priorité dans `findDueIdsSkipLocked` (colonne de priorité sur une
cellule partagée entre équipes) n'apporterait rien tant que le budget a cette marge : **écarté**.

## 2. Deux défauts découverts au passage (toutes offres)

### 2.1 Le cache des points météo d'un parcours ignore le passage en HD

`RouteSampleLookup.samples` (`@CacheResult "weather-route-samples"`) a pour clé **les ids des
traces** du parcours. Sa Javadoc pose qu'une modification crée de nouvelles lignes, donc une
nouvelle clé. C'est vrai pour un import, **faux depuis le rattrapage HD** :
`GpxProcessingService.applyRecompute` réécrit sur place `trackPoints`, `distance` et l'altitude des
**mêmes** lignes `GpxTrack`.

Effet : si une sortie est lue (ou planifiée) entre l'enregistrement FAST et l'écriture HD, ses
points gardent l'altitude FAST et les distances FAST. Le cache expire **24 h après le dernier
accès** (`expire-after-access=PT24H`) : une sortie lue tous les jours garde donc ces valeurs jusqu'au
redémarrage. Il en découle :
- des **bandes d'altitude** (`CellKey.eleBand`, par tranches de 100 m) qui peuvent être fausses,
  donc une prévision lue à la mauvaise altitude ;
- des **heures de passage** décalées si la distance HD diffère (`applyRecompute` signale ce cas :
  `distanceChanged`).

Le planificateur et la lecture partagent le même cache dans une JVM et restent donc cohérents entre
eux : rien n'apparaît `UNAVAILABLE`, c'est juste un peu faux. Les **aperçus** ne sont pas touchés :
leur clé contient `files_revision`, que l'écriture HD fait avancer.

**Correction proposée**, indépendante de l'offre : faire entrer la `version` (`@Version` de
`BaseEntity`, que `applyRecompute` incrémente) de chaque trace dans la clé, ou invalider l'entrée
dans `ElevationRefreshService.write` sur `REFRESHED`. La clé versionnée est plus sûre sur plusieurs
répliques (pas d'invalidation à propager). C'est un préalable au coupe-file : sans elle, une
prévision immédiate figerait les valeurs FAST.

### 2.2 Le formulaire abandonne avant le tick

Pour le point de départ, le client relit au bout de 3, 11 puis 31 s cumulées, puis s'arrête. La
récupération ne passe qu'une fois par minute : la prévision a **environ une chance sur deux**
d'arriver après l'abandon, et la personne doit alors cliquer sur « réessayer ». Le réveil décrit
plus bas corrige ce défaut. À défaut, il faudrait allonger les délais côté client (web et mobile).

## 3. Interaction avec le coupe-file HD

Un point de prévision le long d'un parcours porte une bande d'altitude. Le point de départ n'en
porte pas (`CellKey.of`), donc pas de souci pour lui. Si la météo est demandée **à l'enregistrement**
d'un parcours encore en FAST :

1. la demande immédiate porte sur les bandes FAST ;
2. quelques secondes plus tard (Illimitée), l'écriture HD peut déplacer des points d'une bande ;
3. la lecture, désormais en HD (une fois 2.1 corrigé), demande des cellules que personne n'a
   encore récupérées : ces jambes passent `UNAVAILABLE`, jusqu'au passage suivant du planificateur.

Il faut donc **replanifier aussi après l'écriture HD** des sorties et voyages qui utilisent le
parcours. Le moyen de les trouver existe déjà : `PublicationEndCalculator.refreshUsersOf(route)`,
appelé dans `ElevationRefreshService.write` quand la distance change. Pour l'offre Illimitée, la
séquence devient : enregistrement → prévision FAST en quelques secondes → HD en quelques secondes →
prévision HD. Le surcoût est de quelques cellules, négligeable au vu de la marge du budget.

## 4. Proposition

### 4.1 Ce qui est réservé à l'offre, ce qui ne l'est pas

À trancher (§6). Recommandation :

| Élément | Offre | Raison |
|---|---|---|
| Correction du cache des points (2.1) | toutes | c'est un défaut |
| Réveil de la récupération après `requestPoint` (2.2) | toutes | c'est la promesse du formulaire (« relisez dans quelques secondes »), déjà protégée par `DepartureWeatherGuard` |
| Planification immédiate d'une **sortie ou d'un voyage** enregistré, et réveil | **Illimitée** | c'est le coupe-file : Essentielle garde « dans les 6 minutes » |
| Réveil de la récupération après la planification d'un **aperçu** | **Illimitée** (qui organise ou administre une équipe Illimitée, comme RG-24 et RG-45) | la planification immédiate des aperçus reste pour tout le monde : la retirer serait une régression |
| Replanification après l'écriture HD (§3) | Illimitée | seule l'offre Illimitée planifie dès l'enregistrement ; pour Essentielle, le passage suivant du planificateur suffit |

### 4.2 Backend

1. **`PlanLimits.immediateWeather(Team)`** et **`immediateWeather(userId, domainId)`**. Méthodes
   distinctes de `immediateTrackProcessing`, même si elles renvoient aujourd'hui la même chose : la
   monétisation pourra séparer les deux avantages sans toucher aux points de contrôle. `PlanLimits`
   reste la seule porte (règle d'`API-236`).
2. **`WeatherFetchWorker.drain()` à instance unique par JVM** (`running` / `pending`, comme
   `ElevationRefreshWorker.drain`), appelé par le tick et par le réveil. Aujourd'hui, seul
   `@Scheduled(SKIP)` empêche deux `fetchDue` concurrents. Un réveil parallèle au tick resterait
   correct en base (`SKIP LOCKED` et bail), mais `remainingBudget` puis `recordCalls` ne sont pas
   atomiques ensemble : deux tours simultanés peuvent dépasser le budget par minute d'une centaine
   d'appels.
3. **`WeatherFetchWake.wakeAfterCommit()`**, copie de `ElevationRefreshWake` : un thread virtuel
   après la validation, rien en cas d'annulation, interrupteur
   `pedalons.weather.wake.enabled` (vrai par défaut, faux en `%test`). Il ne fait rien quand le
   disjoncteur est ouvert, car `fetchDue` sort déjà dans ce cas.
4. **`WeatherPlanner.requestRide(long rideId)`** et **`requestTrip(long tripId)`** : même contrat
   que `requestPreview` (après la validation, sans verrou, ne lève jamais d'exception,
   `keepNearer = true` pour ne pas repousser le passage d'autres sorties sur les mêmes cellules,
   `API-211`). Ils réutilisent `RideWeatherPlans.plan(ride)` et `TripWeatherPlans`. Seuls les
   objets publiés et dans l'horizon sont concernés : le filtre est celui de
   `RideRepository.findForWeather`, à décliner pour un id.
   - Suite à donner : le planificateur actuel ouvre ses transactions avec
     `QuarkusTransaction.requiringNew()`. Appelé depuis `afterCompletion`, il faut le lancer sur le
     thread virtuel du réveil (planifier, puis `drain()`), pas dans le rappel de synchronisation
     lui-même.
5. **Points d'appel**, dans la transaction et via un enregistrement après validation :
   - `RideService.createRide`, `updateRide` et `updateStatus` (vers `PUBLISHED`), si
     `immediateWeather(team)` ;
   - `TripService.createTrip`, `updateTrip` et `updateStatus`, de même (les étapes sont enregistrées
     par `updateTrip`) ;
   - `GpxPreviewService` (l. 353 et 727) : après `requestPreview`, `drain()` si
     `immediateWeather(userId, domainId)` ;
   - `PointWeatherService.departure` : `drain()` après `requestPoint`, pour toutes les offres (2.2) ;
   - `ElevationRefreshService.write` sur `REFRESHED` : replanifier les sorties et voyages du
     parcours (§3) si `immediateWeather(route.getTeam())`. Il faut ajouter un équivalent de
     `refreshUsersOf` qui renvoie les ids au lieu de rafraîchir.
6. **Aucun changement de contrat** : `RideWeatherDto` reste identique. Pas de migration non plus.

### 4.3 Clients

Sans eux, le gain reste invisible : la page d'une sortie lit la météo une fois et affiche
`UNAVAILABLE` avec « réessayer ».

- **Web** : sur `RideWeatherSection` et le bloc météo d'un voyage, interroger de nouveau toutes les
  5 à 15 s pendant 2 à 3 min tant que l'état est `UNAVAILABLE` et que la sortie est dans l'horizon,
  sur le modèle de `useGpxPreviewWeather`. La même logique vaut pour les deux offres : pour
  Essentielle, la fenêtre peut se fermer avant la prévision, comme aujourd'hui pour un aperçu.
- **Mobile** : la même chose sur les écrans de sortie et de voyage.

### 4.4 Tests et vérifications

- Backend, sur le modèle d'`ImmediateTrackProcessingTest` (réveil coupé en `%test`, appels directs) :
  - une sortie Illimitée publiée a ses cellules en demande sans passage du planificateur, une sortie
    Essentielle non ;
  - un aperçu suit la règle organisateur ou simple membre ;
  - `drain()` est à instance unique ;
  - le cache des points change après l'écriture HD (2.1).
- e2e : rien de nouveau (la pile e2e n'appelle pas Open-Meteo).
- Recette en production, comme `API-236` : une sortie Illimitée publiée pour demain affiche sa
  météo en moins de 10 s.

### 4.5 Documentation

- OFFRES.md : une ligne « Météo d'une sortie, d'un voyage ou d'un aperçu » dans le tableau du §1, et
  une règle **RG-46** à côté de RG-45.
- Ledger :
  - `API-241` : défaut 2.1 (lot 0), livré le 2026-12-01 ;
  - `API-239` : réveil de la récupération et `drain()` à instance unique (lot 1, défaut 2.2), livré le
    2026-12-01 ;
  - `API-240` : coupe-file météo (§4.2, lot 2), livré le 2026-12-01 (recette en production à faire) ;
  - `WEB-243` et `MOB-208` : interrogation répétée de la météo d'une sortie ou d'un voyage (§4.3, lot 3), livrés le 2026-12-01.

## 5. Ordre et taille

| Lot | Contenu | Taille |
|---|---|---|
| 0 | Correction du cache des points (2.1) | S |
| 1 | `drain()` à instance unique, `WeatherFetchWake`, réveil après `requestPoint` (2.2) | S |
| 2 | `PlanLimits.immediateWeather`, `requestRide`/`requestTrip`, points d'appel, replanification après HD, réveil des aperçus | M |
| 3 | Interrogation répétée côté clients, web et mobile | S + S |
| 4 | OFFRES.md, ledger, recette en production | XS |

Les lots 0 et 1 valent d'être faits même si le coupe-file est refusé.

## 6. Décisions du 2026-12-01

Les recommandations du §4.1 sont toutes retenues :

1. **Météo d'une sortie ou d'un voyage dès la publication : offre Illimitée seule.** Planification
   immédiate, récupération lancée après la validation, et nouvelle planification après l'écriture HD.
   L'offre Essentielle garde le délai d'environ 6 min, rendu supportable par la relecture côté client (§4.3).
2. **Récupération immédiate d'un aperçu : offre Illimitée seule**, avec la même règle que RG-24 et
   RG-45 (la personne organise ou administre une équipe Illimitée du domaine). La planification à
   l'enregistrement reste pour tout le monde.
3. **Point de départ du formulaire : récupération lancée côté serveur pour toutes les offres**
   (défaut 2.2), sans changement côté client.
4. **Pas d'annonce dans l'interface** : l'avantage est décrit dans OFFRES.md (RG-46), puis dans la grille
   tarifaire de `BILL-1`.
