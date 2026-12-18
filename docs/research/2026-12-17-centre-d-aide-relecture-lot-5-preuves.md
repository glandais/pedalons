# Centre d'aide, lot 5 : preuves page par page

Annexe du [rapport de relecture](2026-12-17-centre-d-aide-relecture-lot-5.md). Code lu : `46508ec3a`. Les remarques mineures ont été relevées
avant les corrections.

## `install-app`

**Corrections**

- Aucune : le code ne contredit aucune phrase.

**Affirmations vérifiées**

- l.1 — installer ne demande pas de compte : page sans contrôle de session, `frontend/src/pages/apps/AppsPage.tsx:104` ; route web, `contracts/routes.yaml:152`.
- l.5 — **Applications**, lien du pied de page : `frontend/src/components/common/Layout.tsx:457`, `frontend/src/locales/fr/common.json:1074`.
- l.5, 29, 56 — **Installer l'application** dans le menu seulement si une installation est possible, et mène à la page : `frontend/src/components/common/Layout.tsx:246` (ordinateur), `frontend/src/components/common/Layout.tsx:319` (téléphone), `frontend/src/locales/fr/common.json:1400`.
- l.7, 15 — iPhone, App Store, **Télécharger sur l'App Store** : `frontend/src/pages/apps/AppsPage.tsx:133`, `frontend/src/locales/fr/common.json:365`.
- l.7, 21 — pas de Play Store, **APK Android sans Google Play** : `frontend/src/lib/install/storeLinks.ts:12` (adresse nulle), `frontend/src/pages/apps/AppsPage.tsx:141`.
- l.17 — sur iPhone, **Télécharger** ouvre l'App Store : `frontend/src/lib/install/useInstallOffer.ts:53`, `frontend/src/components/install/InstallBanner.tsx:70`.
- l.23 — limites de l'APK : le texte affiché dit la même chose, `frontend/src/locales/fr/common.json:363`. Non vérifié dans le paquet lui-même.
- l.27 — fenêtre propre : `frontend/server.js:62` (`display: 'standalone'`).
- l.29 — bandeau sur Android quand le navigateur sait installer : `frontend/src/lib/install/useInstallOffer.ts:60`.
- l.30 — **Installer**, carte **Application web** : `frontend/src/pages/apps/AppsPage.tsx:92`, `frontend/src/locales/fr/common.json:374`.
- l.36 à 40 — sur iPhone et iPad, instructions en trois étapes : `frontend/src/lib/install/useInstallOffer.ts:59`, `frontend/src/components/install/InstallInstructionsModal.tsx:16`.
- l.42 — notifications seulement depuis l'icône : `frontend/src/lib/push/webPush.ts:57`.
- l.46 — sans invite, la carte renvoie au menu du navigateur : `frontend/src/pages/apps/AppsPage.tsx:94`.
- l.52 — trois mois : 90 jours, `frontend/src/components/install/InstallBanner.tsx:11` ; « Ne plus proposer », `frontend/src/locales/fr/common.json:1389`.
- l.56 — **Installée** seulement depuis l'icône : `frontend/src/pages/apps/AppsPage.tsx:88`.

**Remarques mineures, non corrigées**

- l.36 (fr, en) — la section « Sur iPhone et iPad » dit que « le bandeau propose l'application mobile ». Le bandeau est masqué à partir du palier `sm` (`frontend/src/components/install/InstallBanner.tsx:55`, `hiddenFrom="sm"`) : un iPad assez large ne le voit pas. Restreindre la phrase à l'iPhone ?
- l.27 (fr, en) — « reçoit vos notifications » : il faut encore les activer dans les réglages (`frontend/src/components/profile/WebPushSettings.tsx:73`). La l.42 le laisse entendre pour l'iPhone seulement. À préciser ?
- l.29 (fr, en) — « le menu de votre compte » suppose une session ouverte (`frontend/src/components/common/Layout.tsx:204`). Sans compte, sur ordinateur, il reste le lien du pied de page, que la phrase cite.

**Défauts du code ou des libellés**

- Aucun.

**Écarts de vocabulaire (site | app)**

- Sans objet : la page ne parle que du site.

## `join-trip`

**Corrections**

- fr l.43
  - avant : Dans l'application, touchez **Se désinscrire** sous **Personnes inscrites** ; ce lien n'apparaît plus une fois le voyage annulé.
  - après : Dans l'application, touchez **Se désinscrire** sous **Personnes inscrites**. Une fois le voyage annulé, la désinscription n'est plus possible, sur le site comme dans l'application.
- en l.35
  - avant : ![A trip's « All »:
  - après : ![A trip's "All":
- en l.43
  - avant : In the app, tap **Leave** under **Participants**; this link no longer appears once the trip is cancelled.
  - après : In the app, tap **Leave** under **Participants**. Once the trip is cancelled, you can no longer leave it, on the website or in the app.
- en l.51
  - avant : In the app, a banner says « Trip cancelled. »;
  - après : In the app, a banner says "Trip cancelled.";
- en l.52
  - avant : The server answers « This trip is over: registration is closed ».
  - après : The server answers "This trip is over: registration is closed".

Preuves :

- `backend/src/main/java/fr/pedalons/service/trip/TripAccessChecker.java:91` : quitter exige un voyage publié.
- Guillemets droits en anglais : choix de typographie, sans preuve de code.

**Affirmations vérifiées**

- l.1 — membres seulement, voyages activés : `backend/src/main/java/fr/pedalons/service/trip/TripAccessChecker.java:91`. Les parcours doivent l'être aussi (`backend/src/main/java/fr/pedalons/service/trip/TripAccessChecker.java:76`), ce que dit la l.66.
- l.1, 15 — une inscription pour tout le voyage : `backend/src/main/java/fr/pedalons/service/trip/TripService.java:581`.
- l.6 — date, distance et météo sur la carte d'étape : `frontend/src/components/trip/TripStageCard.tsx:90`, `mobile/lib/features/trips/presentation/widgets/stage_card.dart:239`.
- l.7 — **Rejoindre le voyage** : `frontend/src/pages/trip/TripDetailPage.tsx:350` ; **Rejoindre** à droite du départ : `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:513`, `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:804`.
- l.11 — ni maximum ni liste d'attente : aucun contrôle de place à l'inscription, `backend/src/main/java/fr/pedalons/service/trip/TripService.java:581`.
- l.11 — voyage commencé encore ouvert : la fin est le départ de la dernière étape, `backend/src/main/java/fr/pedalons/domain/trip/Trip.java:69`.
- l.11 — badge **J'y vais** dans l'app : `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:499` ; sur l'étape choisie du site : `frontend/src/pages/trip/TripDetailPage.tsx:459`.
- l.17 — **Tous**, puis les étapes dans l'ordre, avec date et distance : `frontend/src/components/trip/TripStageBar.tsx:51`, `frontend/src/components/publication/PublicationChildBar.tsx:119`.
- l.17 — ouverture sur **Tous**, ou sur l'étape du lien : `frontend/src/pages/trip/TripDetailPage.tsx:103` ; pas de barre à une étape : `frontend/src/pages/trip/TripDetailPage.tsx:390`.
- l.17 — **l'app a toujours une page propre à l'étape** : `mobile/lib/features/trips/presentation/pages/stage_detail_page.dart:82`, ouverte depuis la carte, `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:907`. Elle montre un rail des étapes, le départ, les chiffres, le parcours, les montées, la description, la météo et les commentaires.
- l.19 — **Météo** et **Difficulté** pour toutes les étapes s'il y a une prévision : `frontend/src/components/trip/TripOverviewMap.tsx:77` ; **Pente** et **Revêtement** ouvrent l'étape du jour, sinon la première avec un parcours : `frontend/src/pages/trip/tripLayerStage.ts:18`.
- l.21 — **Météo des étapes** sur grand écran : `frontend/src/components/weather/ChildWeatherTable.tsx:84`, `frontend/src/components/weather/StageWeatherTable.tsx:50`.
- l.23 — **GPS** d'une étape sur le site, pour toute personne qui lit : `frontend/src/pages/trip/TripDetailPage.tsx:464` ; en haut pour un parcours unique : `frontend/src/pages/trip/TripDetailPage.tsx:336`.
- l.23 — **GPS** dans la liste de l'app, les quatre conditions : `mobile/lib/features/trips/presentation/widgets/stage_card.dart:109` ; sur la page de l'étape, sans condition d'inscription : `mobile/lib/features/trips/presentation/pages/stage_detail_page.dart:563`.
- l.27 — fil par étape et liens entre les fils : `frontend/src/pages/trip/TripDetailPage.tsx:284`, `frontend/src/components/trip/TripThreadLinks.tsx:46`.
- l.31 — résumé, profil bout à bout, une carte par étape, rien sans montée : `frontend/src/components/publication/StageClimbsOverview.tsx:53`, `frontend/src/components/publication/StageClimbsOverview.tsx:59`.
- l.33 — **Montées** ferme le détail sur place : `frontend/src/hooks/useClimbSelection.ts:53`.
- l.39 — dans l'app, montées sous les étapes, sans profil : `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:449`, `mobile/lib/features/trips/presentation/widgets/trip_climbs_overview.dart:34` ; détail d'une montée : `mobile/lib/features/trips/presentation/pages/stage_detail_page.dart:290`.
- l.43 — **Se désinscrire** sans confirmation, absent d'un voyage annulé : `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:593`, `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:656`.
- l.49 à 54 — les quatre cas sont complets pour une page ouverte : `frontend/src/pages/trip/TripDetailPage.tsx:223`, `backend/src/main/java/fr/pedalons/service/common/ContentPermissions.java:153`, `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:506`.
- l.51 — encadré « Voyage annulé. » : `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:329`.
- l.58 — **Participation impossible**, **Réessayer** : `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:531`, `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:545`.
- l.62 — étape retirée, le site montre le voyage : `frontend/src/pages/trip/TripDetailPage.tsx:378`.
- l.66 — voyages ou parcours désactivés, voyage caché : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:381`.

**Remarques mineures, non corrigées**

- l.52 — « Le serveur répond « Ce voyage est terminé… » » : le serveur envoie un code, et ce texte est celui du site (`frontend/src/locales/fr/common.json:904`). Le code `TRIP_FINISHED` n'a pas de texte dans les traductions de l'app. Écrire « Le site répond » ?
- l.19 — le paragraphe de la carte suit une phrase sur l'app sans dire qu'il ne décrit que le site. Dans l'app, la carte du voyage et celle de l'étape sont sur deux pages, et l'interrupteur du voyage n'offre qu'Étapes, Météo et Difficulté (`mobile/lib/features/trips/presentation/widgets/trip_map.dart:418`). Ajouter « Sur le site » ?
- l.21 — « une ligne chacune, dès qu'une prévision existe » : il faut au moins deux étapes avec un parcours, et une étape sans parcours n'a pas de ligne (`frontend/src/components/weather/ChildWeatherTable.tsx:75`). Le lien est sur le nom de l'étape, pas sur toute la ligne (`frontend/src/components/weather/ChildWeatherTable.tsx:147`).
- l.17 — « une barre au-dessus du voyage » : elle est sous l'en-tête, au-dessus des étapes et de la carte (`frontend/src/pages/trip/TripDetailPage.tsx:390`).
- l.54 — « Un encadré vous invite à la rejoindre » : sans session, il invite d'abord à se connecter (`frontend/src/components/publication/AccessAlerts.tsx:35`) ; pour une équipe privée, l'app dit seulement que l'inscription est réservée aux membres (`mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:344`).

**Défauts du code ou des libellés**

- Le site garde **Quitter le voyage** sur un voyage annulé (`frontend/src/pages/trip/TripDetailPage.tsx:353`), alors que le serveur refuse (`backend/src/main/java/fr/pedalons/service/trip/TripAccessChecker.java:91`).
- `TRIP_FINISHED` n'a pas de texte dans `mobile/assets/l10n/fr.json` ni `mobile/assets/l10n/en.json`.
- Site, anglais : « Stage Not Found » (`trips.stage.notFound.title`), l'app et la page écrivent « Stage not found ».

**Écarts de vocabulaire (site | app)**

- S'inscrire : site, Rejoindre le voyage, Join Trip (`trips.detail.actions.join`) ; app, Rejoindre, Join (`trips.join`)
- Se désinscrire : site, Quitter le voyage, Leave Trip (`trips.detail.actions.leave`) ; app, Se désinscrire, Leave (`trips.leave`)
- Badge d'inscription en anglais : site, Joined (`trips.stage.joined`) ; app, Registered (`rides.registered`)
- Cols nommés en anglais : site, {n} named passes (`publication.climbs.named_other`) ; app, {n} named (`trips.climbs.namedCount.other`)

## `ride-weather`

**Corrections**

- fr l.5
  - avant : Avant, la page dit « La météo sera disponible à partir du … » (« Prévision disponible à partir du … » dans l'application), et la carte d'un groupe affiche **Météo dès le…**.
  - après : Avant, la page dit « La météo sera disponible à partir du … » (« Prévision disponible à partir du … » dans l'application), et la carte de la sortie, dans les listes, affiche **Météo dès le…**.
- fr l.35
  - avant : sa page a une section **Météo** avec l'alerte pluie, **Exposition au vent** et **Météo le long du parcours** (chaque point, de l'heure de départ à l'arrivée). Une sortie à un seul groupe montre tout cela sur sa propre page.
  - après : la section **Météo** donne alors l'alerte pluie, **Exposition au vent** et **Météo le long du parcours** (chaque point, de l'heure de départ à l'arrivée). Une sortie à un seul groupe montre tout cela directement.
- en l.5
  - avant : Before that, the page says « The forecast will be available from … » (« Forecast available from … » in the app), and a group's card shows **Weather from…**.
  - après : Before that, the page says "The forecast will be available from …" ("Forecast available from …" in the app), and the ride's card, in the lists, shows **Weather from…**.
- en l.15
  - avant : Your group comes first, and « – » replaces what is not known.
  - après : Your group comes first, and "–" replaces what is not known.
- en l.31
  - avant : « Passages estimated at …, the default speed (the group gives none) ». Rain is announced from a 50 % probability: « … likely (…) around … ».
  - après : "Passages estimated at …, the default speed (the group gives none)". Rain is announced from a 50 % probability: "… likely (…) around …".
- en l.35
  - avant : its page has a **Weather** section with the rain alert, **Wind exposure** and **Weather along the route** (each point, from the start time to the arrival). A ride with a single group shows all of this on its own page.
  - après : the **Weather** section then gives the rain alert, **Wind exposure** and **Weather along the route** (each point, from the start time to the arrival). A ride with a single group shows all of this directly.
- en l.59
  - avant : In the app, the others read « There is no forecast to show for this ride. »
  - après : In the app, the others read "There is no forecast to show for this ride."

Preuves :

- l.5 : `backend/src/main/java/fr/pedalons/service/weather/RideWeatherService.java:73`, aucune météo par groupe au-delà de sept jours ; le libellé est sur la carte de la sortie, `frontend/src/components/card/PublicationCard.tsx:344`.
- l.35 : `mobile/lib/config/router.dart:1464`, un groupe de l'app n'a plus de page à lui (`MOB-244`). La phrase reste vraie avec l'ancienne version de l'app.
- Guillemets droits en anglais : choix de typographie, sans preuve de code.

**Affirmations vérifiées**

- l.1 — toute personne qui lit la sortie : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:202`.
- l.1 — Open-Meteo, préparée en arrière-plan : `backend/src/main/resources/application.properties:584`.
- l.5, 43 — sept jours : `backend/src/main/java/fr/pedalons/service/weather/RideWeatherCalculator.java:33`.
- l.5, 51 — jusqu'à la fin du jour où la sortie se termine, rien si elle est annulée : `backend/src/main/java/fr/pedalons/service/weather/RideWeatherCalculator.java:71`, `backend/src/main/java/fr/pedalons/service/weather/RideWeatherService.java:129`. Dans l'app, la section disparaît aussi : `mobile/lib/features/rides/domain/ride_weather_display.dart:71`.
- l.5 — les deux phrases d'attente : `frontend/src/components/weather/WeatherStatusNotice.tsx:52`, `mobile/lib/features/rides/presentation/widgets/weather_section.dart:228`.
- l.7 — **Prévision ancienne** garde l'affichage : `frontend/src/components/weather/weatherDisplay.ts:97`.
- l.13 — **Météo au départ** sous **Tous** seulement : `frontend/src/pages/ride/RideDetailPage.tsx:636`.
- l.14 — une ligne par groupe : `frontend/src/components/weather/GroupWeatherLine.tsx:19`.
- l.15 — tableau, colonnes, « – », deux groupes au moins : `frontend/src/components/weather/ChildWeatherTable.tsx:76`, `frontend/src/components/weather/ChildWeatherTable.tsx:99` ; votre groupe en premier : `frontend/src/components/weather/GroupWeatherTable.tsx:31`.
- l.19 — **Météo du parcours** du groupe choisi ou du groupe unique : `frontend/src/pages/ride/RideDetailPage.tsx:751`.
- l.21 — quatre repères : `frontend/src/components/weather/useRouteVerdictTiles.tsx:63` (températures), puis l.87, 189 et 211.
- l.22 — un point tous les 15 km : `backend/src/main/resources/application.properties:628` ; tableau ou curseur : `frontend/src/components/weather/RouteWeather.tsx:195`.
- l.25 — couleur et gris : `frontend/src/locales/fr/common.json` (`rides.weather.map.intensity`) ; point partagé avec la carte : `frontend/src/pages/ride/RideDetailPage.tsx:137`.
- l.31 — vitesse du groupe, sans pause, sinon 25 km/h : `backend/src/main/java/fr/pedalons/service/weather/RideWeatherCalculator.java:57`, `backend/src/main/java/fr/pedalons/service/weather/RideWeatherCalculator.java:30`.
- l.31 — pluie dès 50 % : `backend/src/main/java/fr/pedalons/service/weather/RideWeatherCalculator.java:36`, comparaison « supérieur ou égal » l.401.
- l.35 — **Météo au départ de…**, celui de votre groupe : `mobile/lib/features/rides/presentation/widgets/departure_weather_section.dart:18`, `mobile/lib/features/rides/presentation/pages/ride_detail_page.dart:1017`.
- l.35 — **ce qu'affiche la vue d'un groupe** : alerte pluie, **Exposition au vent**, **Météo le long du parcours** repliée : `mobile/lib/features/rides/presentation/widgets/weather_section.dart:331`, `mobile/lib/features/rides/presentation/pages/ride_detail_page.dart:980`.
- l.35 — un point touché est repéré sur la carte : `mobile/lib/features/rides/presentation/pages/ride_detail_page.dart:534` ; source derrière ⓘ : `mobile/lib/features/rides/presentation/widgets/weather_leg_sections.dart:561`.
- l.37 — pas de tableau dans l'app : la section **Tous** ne montre que le départ, `mobile/lib/features/rides/presentation/pages/ride_detail_page.dart:1145`.
- l.47 — **Réessayer** : `frontend/src/components/weather/WeatherStatusNotice.tsx:73`, `mobile/lib/features/rides/presentation/widgets/weather_section.dart:213`.
- l.55 — sans parcours, départ seulement : `frontend/src/components/weather/RouteWeatherSection.tsx:121`.
- l.59 — message réservé à l'organisation : `frontend/src/components/weather/weatherDisplay.ts:113`, `mobile/lib/features/rides/domain/ride_weather_display.dart:54` ; texte des autres dans l'app : `mobile/lib/features/rides/presentation/widgets/weather_section.dart:207`.

**Remarques mineures, non corrigées**

- l.31 — « Pluie probable (…) vers … » : c'est le texte de l'app et de la bulle de la carte du site (`frontend/src/components/weather/WeatherCheckpointMarkers.tsx:232`). Dans la **Météo du parcours** du site, le repère **Pluie** dit « Dès 10:00 (12 km), 70 %. » (`frontend/src/components/weather/useRouteVerdictTiles.tsx:93`). Remplacer la citation par « avec l'heure où elle est attendue » ?
- l.31 — « Passages estimés à …, vitesse par défaut (le groupe n'en indique pas) » est le texte du site ; l'app écrit « vitesse par défaut : le groupe n'en indique pas » (`rides.weather.legSpeedDefault`).
- l.35 — « Le mode **Météo** de la carte colore le tracé comme sur le site » : sous **Tous**, l'app ne colore que le groupe où l'on est inscrit, sinon le mode n'est pas offert (`mobile/lib/features/rides/presentation/widgets/ride_groups_map.dart:938`).
- l.35 — l'app ouvre la sortie sur votre groupe quand vous participez, pas sur **Tous** (`mobile/lib/features/rides/presentation/pages/ride_detail_page.dart:272`) : les cartes des groupes sont alors sous **Tous**. À dire ?
- l.7 — « avec le badge » : dans la section **Météo** de l'app, c'est un bandeau (`mobile/lib/features/rides/presentation/widgets/weather_section.dart:281`).
- l.19 à 23 — « de haut en bas » : sur grand écran, les tronçons de vent sont la première ligne du tableau heure par heure, pas un bloc à part (`frontend/src/components/weather/RouteWeather.tsx:196`) ; ils suivent le tableau sur téléphone seulement (`frontend/src/components/weather/RouteWeather.tsx:224`).
- l.13 — « au lieu de rendez-vous » : sans lieu, c'est le départ du premier parcours de groupe (`backend/src/main/java/fr/pedalons/service/weather/RideWeatherPlans.java:151`).
- l.51 — « Rien ne s'affiche » : un brouillon n'a pas de météo non plus (`backend/src/main/java/fr/pedalons/service/weather/RideWeatherService.java:130`). Ajouter ce cas, utile à l'organisation ?

**Défauts du code ou des libellés**

- À plus de sept jours, aucune carte de groupe n'annonce la date d'ouverture, sur le site comme dans l'app : le serveur n'envoie pas de météo par groupe (`backend/src/main/java/fr/pedalons/service/weather/RideWeatherService.java:79`). Peut-être voulu.

**Écarts de vocabulaire (site | app)**

- Prévision à venir : site, La météo sera disponible à partir du … (`rides.weather.notYetAvailable`) ; app, Prévision disponible à partir du … (`rides.weather.notYetAvailable`)
- Prévision absente : site, La météo n'est pas disponible pour le moment. (`rides.weather.unavailable`) ; app, Météo indisponible pour le moment. (`rides.weather.unavailableTitle`)
- Détail le long de la route : site, Heure par heure, à votre passage (`rides.weather.route.timeline.title`) ; app, Météo le long du parcours (`rides.weather.alongRouteTitle`)
- Section d'un groupe : site, Météo du parcours (`rides.group.weatherTitle`) ; app, Météo (`rides.weather.title`)

## `calendar`

**Corrections**

- fr l.7
  - avant : (rien)
  - après : Sur un téléphone, le site n'affiche que le mois : touchez l'année, en haut, pour en choisir un autre.
- en l.7
  - avant : (rien)
  - après : On a phone, the website only shows the month: tap the year, at the top, to choose another one.

Preuves :

- `frontend/src/components/calendar/CalendarView.tsx:498` demande l'affichage adaptatif ; sous 600 px, la bibliothèque `@mantine/schedule` ne montre que le mois et un bouton d'année.

**Affirmations vérifiées**

- l.1, 49 — calendrier et flux d'une équipe réservés à ses membres, quel que soit le rôle : `backend/src/main/java/fr/pedalons/service/calendar/CalendarAccessChecker.java:63` ; à l'écran : `frontend/src/pages/calendar/TeamCalendarPage.tsx:62`, `mobile/lib/features/teams/presentation/pages/team_agenda_page.dart:138`.
- l.1, 53 — sans équipe, calendrier vide : `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:236`.
- l.5 — sorties, voyages et étapes : `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:285` ; **Calendrier** dans le sélecteur : `frontend/src/pages/calendar/TeamCalendarPage.tsx:92` ; onglet de l'app : `mobile/lib/core/adaptive/navigation_destination.dart:49`.
- l.8, 9 — types et portée : `frontend/src/pages/calendar/CalendarPage.tsx:46`, `frontend/src/pages/calendar/CalendarPage.tsx:52`, `mobile/lib/features/calendar/presentation/widgets/calendar_toolbar.dart:106`.
- l.10 — heure du départ de votre groupe : `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:409`.
- l.14 — textes du mois vide : `frontend/src/components/calendar/CalendarMonthEmpty.tsx:98`, `mobile/lib/features/calendar/presentation/pages/calendar_page.dart:432`.
- l.18 — **30 jours passés, 180 à venir** : `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:534`, `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:538`, employés par les deux flux (l.97 et l.121).
- l.18 — contenu du flux : titre, équipe, lieu et lien : `backend/src/main/java/fr/pedalons/service/calendar/IcsGenerationService.java:93`.
- l.20 — place du bloc : `frontend/src/pages/calendar/CalendarPage.tsx:97`, `frontend/src/pages/calendar/TeamCalendarPage.tsx:127`, `mobile/lib/features/calendar/presentation/pages/calendar_page.dart:231` ; lien masqué dans l'app : `mobile/lib/features/calendar/presentation/widgets/calendar_subscription_card.dart:170`.
- l.22, 23 — **S'abonner** et copie : `frontend/src/components/calendar/IcsFeedSettings.tsx:118`, `frontend/src/components/calendar/IcsFeedSettings.tsx:103`, `mobile/lib/features/calendar/presentation/widgets/calendar_subscription_card.dart:181`.
- l.27 — **un jeton commun à tous les flux**, qui suffit pour lire : `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:213`, `backend/src/main/java/fr/pedalons/api/calendar/CalendarResource.java:116`.
- l.33, 34 — l'ancien jeton est supprimé aussitôt : `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:161`.
- l.41 — l'app copie le lien et le dit : `mobile/lib/features/calendar/presentation/widgets/calendar_subscription_card.dart:242`.
- l.45 — **90 jours** sans lecture, puis refus ; rouvrir la page crée un lien neuf : `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:84`, `backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:143`.

**Remarques mineures, non corrigées**

- l.10 — « Le badge **J'y vais** » : c'est un badge dans l'app (`mobile/lib/features/calendar/presentation/widgets/agenda_card.dart:257`) ; sur le site, c'est un simple texte dans la ligne ou l'infobulle, avec un trait de couleur (`frontend/src/components/calendar/CalendarView.tsx:292`). Écrire « La mention » ?
- l.14 — le bouton **Aller au prochain mois avec une sortie** n'apparaît que si l'un des six mois suivants a un événement (`frontend/src/components/calendar/calendarMonth.ts:13`) ; un mois vidé par un filtre propose d'effacer les filtres (`frontend/src/components/calendar/CalendarMonthEmpty.tsx:91`).
- l.31 — « pour désabonner un appareil » : régénérer coupe tous les appareils et tous les flux. La l.34 le dit ; le rapprocher ?
- l.20 — dans l'app, le bloc est aussi dans l'Agenda d'une équipe, pour elle seule, et sur la page d'un voyage (`mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:559`).

**Défauts du code ou des libellés**

- Sur téléphone, le calendrier du site n'a ni flèches ni **Aujourd'hui** dans la vue du mois (voir plus haut).
- Le nom du flux global est en français pour tout le monde : « Pedalons - Mes sorties » (`backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:100`).

**Écarts de vocabulaire (site | app)**

- Copier (anglais) : site, Copy link (`calendar.ics.copyLink`) ; app, Copy the link (`calendar.subscription.copy`)
- Régénérer (anglais) : site, Regenerate link (`calendar.ics.regenerate`) ; app, Regenerate the link (`calendar.subscription.regenerate`)
- Titre du bloc : site, sans titre, seulement un texte (`calendar.ics.description`) ; app, Abonnement calendrier (`calendar.subscription.title`)

## `ads`

**Corrections**

- fr l.5
  - avant : Ouvrez **Annonces** dans l'équipe, puis touchez **Créer une annonce** (**Publier une annonce** dans l'application).
  - après : Ouvrez **Annonces** dans l'équipe, puis touchez **Créer une annonce** (**Créer** dans l'application).
- fr l.36
  - avant : Une annonce se modifie par la personne qui l'a publiée, tant qu'elle est membre, ou par le rôle Administrateur de l'équipe, pour toutes les annonces.
  - après : Une annonce se modifie par la personne qui l'a publiée, tant qu'elle est membre, ou par le rôle Administrateur de l'équipe, pour toutes les annonces, sauf les brouillons des autres.
- fr l.46
  - avant : Au-delà de 10 messages en une heure, la fenêtre indique dans combien de minutes réessayer.
  - après : Au-delà de 10 messages en une heure, la fenêtre indique combien de temps attendre avant de réessayer.
- en l.1
  - avant : a person who administers the team ticks **Enable Ads** in its settings (see [Create and set up a team](/help/create-a-team)).
  - après : a person who administers the team ticks **Enable Ads** (**Enable classifieds** in the app) in its settings (see [Create and set up a team](/help/create-a-team)).
- en l.5
  - avant : Open **Ads** in the team, then tap **Create an ad** (**Post an ad** in the app).
  - après : Open **Ads** in the team, then tap **Create an ad** (**Create** in the app).
- en l.6
  - avant : Give it a **Title**, choose the **Ad type** (**Sale**, **Rental** or **Wanted**) and, if you wish, a **Price**. Leave it empty if the price is open to negotiation. For a **Rental**, the **Rental period** is required:
  - après : Give it a **Title**, choose the **Ad type** (**Sale**, **Rental** or **Wanted**; in the app, **For sale**, **For rent** or **Wanted**) and, if you wish, a **Price**. Leave it empty if the price is open to negotiation. For a rental, the **Rental period** is required:
- en l.36
  - avant : An ad can be edited by the person who posted it, as long as they are a member, or by the team's Administrator role, for every ad.
  - après : An ad can be edited by the person who posted it, as long as they are a member, or by the team's Administrator role, for every ad except other people's drafts.
- en l.46
  - avant : Beyond 10 messages in an hour, the window says in how many minutes to try again.
  - après : Beyond 10 messages in an hour, the window says how long to wait before trying again.

Preuves :

- l.36 : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:312`.
- l.46 : `mobile/lib/features/ads/presentation/widgets/ad_contact_sheet.dart:156`, l'app écrit « 1 heure ».
- l.5 : `mobile/lib/core/lists/list_toolbar.dart:41`.
- l.1 et l.6 (anglais) : `mobile/lib/features/teams/presentation/pages/team_editor_page.dart:1004`, `mobile/lib/features/ads/presentation/pages/ad_editor_page.dart:586`.

**Affirmations vérifiées**

- l.1 — tout rôle suffit pour publier : `backend/src/main/java/fr/pedalons/service/ad/AdAccessChecker.java:39-47`
- l.1 — tout rôle suffit pour répondre (il faut pouvoir lire l'annonce) : `backend/src/main/java/fr/pedalons/service/ad/AdService.java:347-348`
- l.1 — il faut que l'équipe ait activé les annonces : `backend/src/main/java/fr/pedalons/service/ad/AdAccessChecker.java:43-45`
- l.1 — sans cela, pas d'onglet : site `frontend/src/hooks/useNavItems.ts:255-264`, app `mobile/lib/features/teams/presentation/widgets/team_sections.dart:226`
- l.5 — « Créer une annonce » sur le site : `frontend/src/pages/ad/AdListPage.tsx:148`
- l.6 — titre, type, prix : site `frontend/src/components/ad/AdEditor.tsx:83`, `105-116`, `121` ; app `mobile/lib/features/ads/presentation/pages/ad_editor_page.dart:555`, `575`, `602`
- l.6 — prix vide si négociable : `frontend/src/components/ad/AdEditor.tsx:122`
- l.6 — période obligatoire pour une location, jour, semaine ou mois : `backend/src/main/java/fr/pedalons/service/ad/AdService.java:457-459`, `frontend/src/components/ad/AdEditor.tsx:143-145`
- l.7 — images dans la description : `frontend/src/components/ad/AdEditor.tsx:155-164`, `mobile/lib/features/ads/presentation/pages/ad_editor_page.dart:645`
- l.8 — « Description du lieu » et « Localisation » : `frontend/src/components/ad/AdEditor.tsx:168`, `176` ; app `mobile/lib/features/ads/presentation/pages/ad_editor_page.dart:668`, `684`
- l.9 — brouillon visible de son auteur seul dans l'équipe, publié visible des membres : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:282-317` ; une annonce est toujours réservée aux membres : `backend/src/main/java/fr/pedalons/service/ad/AdService.java:470`
- l.10 — boutons de validation : `frontend/src/pages/ad/CreateAdPage.tsx:95`, `mobile/lib/features/ads/presentation/pages/ad_editor_page.dart:513`
- l.16 — point flouté au centre d'une case d'environ 1 km : `backend/src/main/java/fr/pedalons/common/CoarseLocation.java:31`, `backend/src/main/java/fr/pedalons/dto/ads/response/AdDto.java:154`
- l.16 — disque sans point : `frontend/src/components/ad/AdLocationMap.tsx:98-109`, `mobile/lib/features/ads/presentation/widgets/ad_location_map.dart:110-113`
- l.16 — même secteur pour l'auteur sur la page de son annonce (le formulaire, lui, garde le point exact) : `backend/src/main/java/fr/pedalons/dto/ads/response/AdDto.java:152-154`, `backend/src/main/java/fr/pedalons/service/ad/AdService.java:418-420`
- l.22, l.24 — « Répondre à l'annonce », « Envoyer » : `frontend/src/pages/ad/AdDetailPage.tsx:245`, `frontend/src/components/ad/AdContactModal.tsx:183` ; app `mobile/lib/features/ads/presentation/pages/ad_detail_page.dart:316`, `mobile/lib/features/ads/presentation/widgets/ad_contact_sheet.dart:280`
- l.23, l.42 — de 10 à 2 000 caractères : `backend/src/main/java/fr/pedalons/dto/ads/request/AdContactRequest.java:22`, annotation `@Size(min = 10, max = 2000)` ; app `mobile/lib/features/ads/presentation/widgets/ad_contact_sheet.dart:17-18`
- l.28 — message par e-mail, réponse directe à l'adresse de qui écrit : `backend/src/main/java/fr/pedalons/service/ad/AdContactEmailService.java:47-59`
- l.28 — la fenêtre le rappelle avant l'envoi : `frontend/src/components/ad/AdContactModal.tsx:157-159`, `mobile/lib/features/ads/presentation/widgets/ad_contact_sheet.dart:251-254`
- l.28 — pas de bouton sur sa propre annonce : `frontend/src/pages/ad/AdDetailPage.tsx:137`, `mobile/lib/features/ads/presentation/pages/ad_detail_page.dart:310`
- l.30, l.46 — 10 messages par heure et par personne, toutes annonces confondues : `backend/src/main/resources/application.properties:163-164`, `backend/src/main/java/fr/pedalons/service/ad/AdService.java:397-403`
- l.34 — Publier, Dépublier, Supprimer, Restaurer, Supprimer définitivement : `frontend/src/pages/ad/AdDetailPage.tsx:252-287`, `mobile/lib/features/ads/presentation/widgets/ad_manage_menu.dart:33-46`
- l.34 — effacement définitif, photos comprises : `backend/src/main/java/fr/pedalons/service/ad/AdService.java:309-316`, `backend/src/main/java/fr/pedalons/domain/common/TeamEntity.java:99`
- l.36 — l'auteur, tant que membre : `backend/src/main/java/fr/pedalons/service/ad/AdAccessChecker.java:81-85`
- l.42 — un envoi échoué ne compte pas et le texte reste : `backend/src/main/java/fr/pedalons/service/ad/AdService.java:365-377`, `frontend/src/components/ad/AdContactModal.tsx:122-131`
- l.50 — refus à l'envoi, fenêtre fermée, message sur la page, bouton retiré : `backend/src/main/java/fr/pedalons/service/ad/AdService.java:357-359`, `frontend/src/pages/ad/AdDetailPage.tsx:242-243` et `381-384`, `mobile/lib/features/ads/presentation/pages/ad_detail_page.dart:303-309`
- l.50 — réglage dans Confidentialité : `frontend/src/pages/profile/ProfilePrivacyPage.tsx:35-37`, `mobile/lib/features/profile/presentation/pages/profile_privacy_page.dart:74`
- l.54 — « Réservées aux membres » : `frontend/src/pages/ad/AdListPage.tsx:91-98`, `mobile/lib/features/ads/presentation/pages/ads_page.dart:137-143`

**Remarques mineures, non corrigées**

- l.9 — « visible que de vous » : un admin de la plateforme peut ouvrir un brouillon par son lien, sans le voir dans les listes (`backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:325-331`). Le dire sur cette page ? L'administration de la plateforme est hors du sujet de l'aide.
- l.23 — « Votre message » est le nom du champ sur le site (`frontend/src/components/ad/AdContactModal.tsx:168`) ; dans l'app le champ n'a pas de nom, seulement un texte d'exemple (`mobile/lib/features/ads/presentation/widgets/ad_contact_sheet.dart:199-200`). Garder le gras ?
- l.34 — dans l'app, « Modifier l'annonce » et « Gérer l'annonce » sont des icônes (crayon et « ⋯ ») ; les mots ne sont que leurs noms pour le lecteur d'écran (`mobile/lib/features/ads/presentation/pages/ad_detail_page.dart:141-153`). Nommer les icônes ?
- l.34 — si une annonce a été retirée par la modération, le rôle Administrateur ne peut ni la restaurer ni l'effacer, seul un admin de la plateforme le peut (`backend/src/main/java/fr/pedalons/service/common/TeamEntityService.java:120-124`). À dire ici ou dans la page sur les signalements ?
- l.34 — l'auteur d'une annonce supprimée, s'il n'a pas le rôle Administrateur, ne peut pas la restaurer lui-même. La page le laisse entendre sans l'écrire.
- l.34 — oubli : une annonce supprimée n'est dans aucune liste, même pour le rôle Administrateur (`backend/src/main/java/fr/pedalons/service/ad/AdService.java:155`). Voir « À lire par une personne » du rapport.

**Défauts du code ou des libellés**

- Le délai annoncé après 10 messages est toujours de 60 minutes, même si le plus ancien message date de 59 minutes : `backend/src/main/java/fr/pedalons/service/ad/AdService.java:402-403`. Le générateur de parcours, lui, calcule le vrai reste (`backend/src/main/java/fr/pedalons/service/route/network/RouteGeneratorGuard.java:79`).
- Une annonce supprimée n'est dans aucune liste, même pour le rôle Administrateur ; le badge « Supprimé » prévu sur la carte de l'app (`mobile/lib/features/ads/presentation/widgets/ad_card.dart:98`) ne peut donc pas s'y voir.
- Un rôle Administrateur qui dépublie l'annonce d'une autre personne ne la voit plus ensuite et ne peut plus la republier (conséquence de `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:312-317`).

**Écarts de vocabulaire (site | app)**

- ouvrir le formulaire : site, Créer une annonce (`list.create.ad`) ; app, Créer (`lists.create`), nom lu : Publier une annonce (`lists.createLabel.ad`)
- titre du formulaire : site, Créer une annonce (`ads.create.title`) ; app, Créer une annonce (`ads.editor.createTitle`)
- valider une annonce : site, Créer l'annonce (`ads.create.submit`) ; app, Publier l'annonce (`ads.editor.create`)
- lieu écrit : site, Description du lieu (`ads.create.locationDescriptionLabel`) ; app, Lieu, en quelques mots (`ads.editor.place`)
- supprimer, restaurer : site, Supprimer, Restaurer (`actions.delete`, `actions.restore`) ; app, Supprimer l'annonce, Restaurer l'annonce (`ads.manage.delete`, `ads.manage.restore`)
- personne injoignable : site, Ce membre a choisi de ne pas recevoir de messages… (`ads.contact.error.optedOut`) ; app, Cette annonce ne reçoit pas de messages. (`ads.contact.optedOut`)
- activer les annonces (anglais) : site, Enable Ads (`teams.create.form.enableAds.label`) ; app, Enable classifieds (`teams.editor.enableAds`)
- types (anglais) : site, Sale, Rental (`ads.adType.*`) ; app, For sale, For rent (`ads.adType.*`)
- option de contact (anglais) : site, Can be contacted by members (`profile.contactable.label`) ; app, Be contacted by members (`profile.contactable.title`)

## `find-route`

**Corrections**

- fr l.5
  - avant : Sur le site, ouvrez **Parcours** sur la page d'une équipe, ou **Explorer** pour parcourir ceux de toutes les équipes.
  - après : Sur le site, ouvrez **Parcours** sur la page d'une équipe, ou **Explorer** pour parcourir ceux de vos équipes et les parcours publics des équipes publiques.
- fr l.20
  - avant : carte, profil d'altitude, distance, dénivelé positif et négatif, puis les points du parcours et **Cols et montées**.
  - après : carte, profil d'altitude, distance, dénivelé positif (et négatif sur le site), puis les points du parcours et **Cols et montées**.
- fr l.49
  - avant : il apparaît en **Plein écran**, où le profil se replie dans un tiroir **Profil**.
  - après : il apparaît une fois la carte agrandie (bouton **Agrandir**), où le profil se replie dans un tiroir **Profil**.
- en l.5
  - avant : On the website, open **Routes** on a team's page, or **Explore** to browse the routes of every team.
  - après : On the website, open **Routes** on a team's page, or **Explore** to browse those of your teams and the public routes of public teams.
- en l.20
  - avant : map, elevation profile, distance, elevation gain and loss, then the route's points and **Climbs**.
  - après : map, elevation profile, distance, elevation gain (and loss on the website), then the route's points and **Climbs**.
- en l.34
  - avant : ![The « Climbs » layer ticked in the legend, badges at the tops](find-route-climbs-layer)
  - après : ![The "Climbs" layer ticked in the legend, badges at the tops](find-route-climbs-layer)
- en l.49
  - avant : it appears in **Fullscreen**, where the profile folds into a **Profile** drawer.
  - après : it appears once the map is enlarged (the **Expand** button), where the profile folds into a **Profile** drawer.

Preuves :

- l.5 : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:435`.
- l.20 : `mobile/lib/features/routes/presentation/pages/route_detail_page.dart:244`, deux chiffres seulement.
- l.49 : `mobile/lib/features/routes/presentation/widgets/route_map.dart:321`.
- Guillemets droits en anglais : choix de typographie, sans preuve de code.

**Affirmations vérifiées**

- l.1 — « Équipe uniquement » pour les membres seuls, les autres sans compte, quelle que soit l'équipe : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:249-254`, `282-286`, `448-453`
- l.5 — entrées : site `frontend/src/hooks/useNavItems.ts:245-252`, `frontend/src/pages/route/AllRoutesPage.tsx:38` ; app `mobile/lib/features/routes/presentation/pages/routes_page.dart:167`
- l.7 — recherche : `frontend/src/components/route/RouteFilterPanel.tsx:74`, `mobile/lib/features/routes/presentation/widgets/routes_toolbar.dart:69`
- l.8 — les cinq filtres : `frontend/src/components/route/RouteFilterPanel.tsx:127-211`, `mobile/lib/features/routes/presentation/widgets/route_filter_sheet.dart:125-178`
- l.8 — tags, dans une équipe seulement, sous **Filtres** sur le site, dans la même fenêtre dans l'app : `frontend/src/pages/route/RouteListPage.tsx:79-84`, `mobile/lib/features/routes/presentation/widgets/route_filter_sheet.dart:190`
- l.9 — quatre ordres, croissant ou décroissant (la « dernière utilisation » n'est pas offerte ici) : `frontend/src/components/route/RouteFilterPanel.tsx:87-105`, `mobile/lib/features/routes/presentation/widgets/route_filter_sheet.dart:473-507`
- l.10 — trois vues : `frontend/src/components/route/RouteViewSwitch.tsx:9`, `mobile/lib/features/routes/presentation/pages/routes_page.dart:255-260`
- l.12 — portée, session ouverte : `frontend/src/components/common/MembershipSelect.tsx:46-57`, `frontend/src/hooks/filters/membership.ts:7-12` ; app `mobile/lib/core/lists/list_scope.dart:17-22`
- l.12 — « Autour de moi » sur la vue Carte de l'app : `mobile/lib/features/routes/presentation/widgets/routes_map_view.dart:219`
- l.16 — plus de 200 résultats, retour possible : `frontend/src/hooks/filters/routeFilters.ts:33` et `42-48`, `mobile/lib/features/routes/domain/route_filters.dart:52`, `mobile/lib/features/routes/presentation/pages/routes_page.dart:459-472`
- l.16 — l'ordre est gardé : `frontend/src/hooks/useRouteFilters.ts:28-42`, `mobile/lib/features/routes/domain/route_filters.dart:280-286`
- l.24 — repère lié entre carte et profil : `frontend/src/components/route/RouteMapView.tsx:118` et `202-231`, `mobile/lib/features/routes/presentation/widgets/route_section.dart:221-225` et `380-388`
- l.24 — profil « provisoire » : `frontend/src/components/route/RouteDetailView.tsx:136-140`, `mobile/lib/features/routes/presentation/widgets/route_section.dart:371-378`
- l.25 — **Revêtement** seulement s'il est connu : `mobile/lib/features/routes/presentation/widgets/route_section.dart:197-200` et `234` ; attente signalée : `mobile/lib/features/routes/presentation/widgets/route_surface_section.dart:109-116` ; site : `frontend/src/components/route/ColorModeControls.tsx:16-17`, crédit `frontend/src/components/route/RouteSurfaceSummary.tsx:81`
- l.26 — nom : point posé au sommet, sinon col ou sommet d'OpenStreetMap, sinon « Montée N » : `backend/src/main/java/fr/pedalons/service/route/ClimbNaming.java:15-33`, `frontend/src/components/route/climbs/ClimbList.tsx:63-100`, `mobile/lib/features/routes/presentation/widgets/route_climbs_section.dart:67-103`
- l.30 — légende du site, dégradé gradué au-dessus du profil : `frontend/src/components/route/RouteMapView.tsx:198` et `248-253`, `frontend/src/components/route/TraceScale.tsx:33-60` ; légende en plein écran : `frontend/src/components/route/RouteFullscreenView.tsx:269`
- l.32 — trait épais, pastille avec catégorie ou numéro, décochée à l'ouverture : `frontend/src/components/route/climbs/ClimbLayer.tsx:73-130`, `frontend/src/hooks/useClimbView.ts:54`
- l.38 — panneau à côté de la carte ou feuille du bas : `frontend/src/components/route/climbs/ClimbPanel.tsx:70-116` ; cadrage sur ordinateur seulement : `frontend/src/hooks/useClimbView.ts:116-119`
- l.40 — tranches de 200 à 500 m, plus longues sur une longue montée : `frontend/src/lib/climbSections.ts:10-13` et `61-62`
- l.42, l.43 — chiffres et revêtement : `frontend/src/components/route/climbs/ClimbDetail.tsx:131-163`
- l.45 — l'adresse retient la montée : `frontend/src/hooks/useClimbSelection.ts:8-12` ; Échap et « Montées » : `frontend/src/components/route/climbs/ClimbPanel.tsx:58-68`, `frontend/src/components/route/climbs/ClimbDetail.tsx:73-83`
- l.49 — pas de légende sur la page de l'app, présente en plein écran avec le tiroir **Profil** : `mobile/lib/features/routes/presentation/widgets/route_map.dart:351-365`, `mobile/lib/features/routes/presentation/widgets/trace_profile.dart:292-301`
- l.55 — retrait du filtre le plus utile, avec aperçu, sur les deux : `frontend/src/components/route/RouteDeadEnd.tsx:91-154`, `mobile/lib/features/routes/presentation/pages/routes_page.dart:584-601`
- l.57 — « Parcours introuvable » : clé `routes.detail.notFound.title` du site, `mobile/lib/features/routes/presentation/pages/route_detail_page.dart:644`

**Remarques mineures, non corrigées**

- l.16 — sur le site et dans l'app, **Effacer les filtres** remet aussi la portée d'Explorer à son réglage de départ (`frontend/src/hooks/useRouteFilters.ts:41`, `mobile/lib/features/routes/domain/route_filters.dart:280-286`). « Les critères » le dit-il assez ?
- l.10 — sur le site, le sélecteur ne montre que des icônes, les noms sont dans l'info-bulle (`frontend/src/components/common/ListViewSwitch.tsx:69-72`).
- l.25 — dans l'app, le crédit OpenStreetMap est derrière un bouton « ⓘ » au bout de la répartition (`mobile/lib/features/routes/presentation/widgets/route_surface_section.dart:66-69`), pas écrit en clair. Suffisant ?
- l.26, l.38, l.49 — l'app ouvre désormais aussi le détail d'une montée et offre la couche en plein écran. Les phrases disent « sur le site » et restent vraies ; c'est la décision déjà prise (`MOB-264` attend une version publiée). Rien à corriger maintenant.
- l.30 et l.32 — sur le site, la légende de la carte plein écran explique les couleurs mais ne propose pas la couche **Cols et montées** (`frontend/src/components/route/RouteFullscreenView.tsx:269`, à comparer à `frontend/src/components/route/RouteMapView.tsx:248`). Le dire ?
- l.38 — la pastille et le trait n'existent que si la couche est cochée, ou pour la montée déjà ouverte (`frontend/src/components/route/climbs/ClimbLayer.tsx:53-56`). Ajouter « si la couche est cochée » ?
- l.57 — « Le lien est périmé » : une ancienne adresse de parcours continue pourtant de mener au parcours (`backend/src/main/java/fr/pedalons/service/common/TeamEntityService.java:87-96`). Préférer « Le lien est incomplet ou faux » ?
- l.41 — oubli : seuls les trois passages les plus raides sont gardés (`frontend/src/lib/climbSections.ts:21`).

**Défauts du code ou des libellés**

- Le message du site dit seulement que le parcours « n'existe pas » (`routes.detail.notFound.message`), celui de l'app ajoute « ou a été supprimé » (`routes.notFoundMessage`) ; aucun ne dit qu'il peut être réservé à une équipe.

**Écarts de vocabulaire (site | app)**

- filtre du revêtement : site, Type de revêtement (`routes.list.filters.surfaceType.label`) ; app, Revêtement (`routes.filters.surfaceType`)
- ordre par date : site, Date de modification (`routes.list.filters.sort.DATE_TIME`) ; app, Date (`routes.sort.date_time`)
- agrandir la carte : site, Carte plein écran (`map.fullscreen.open`) ; app, Agrandir (`map.enlarge`)
- recherche (anglais) : site, Search routes… (`routes.list.search.placeholder`) ; app, Search for a route… (`routes.filters.searchPlaceholder`)
- dénivelé, ordre (anglais) : site, Elevation gain (`routes.list.filters.sort.ELEVATION_GAIN`) ; app, Elevation (`routes.sort.elevation_gain`)

## `create-ride`

**Corrections**

- fr l.18
  - avant : Dès qu'elle a un nom, un brouillon est créé, et la feuille l'enregistre seule environ deux secondes après votre dernière modification. Le pied de page dit **Brouillon**, puis **Enregistré à…**, ou ce qui manque.
  - après : Un brouillon est créé quand vous quittez le champ du nom, après une modification ; ensuite, la feuille l'enregistre seule environ deux secondes après votre dernière modification. Le pied de page dit **Enregistré à…**, ou ce qui manque. Une sortie ouverte depuis un modèle a déjà un nom, mais son brouillon naît de la même façon.
- fr l.53
  - avant : Touchez **Créer une sortie** dans l'agenda de l'équipe.
  - après : Touchez **Créer** dans l'agenda de l'équipe.
- fr l.71
  - avant : Le pied de page nomme le nom, la date et l'heure, le lieu de départ ou les groupes qui manquent. Corrigez-les :
  - après : Le pied de page nomme ce qui manque : le nom, la date et l'heure ou les groupes. Corrigez-le :
- en l.18
  - avant : As soon as it has a name, a draft is created, and the sheet saves it by itself about two seconds after your last change. The foot of the sheet says **Draft**, then **Saved at…**, or what is missing.
  - après : A draft is created when you leave the name field, after a change; from then on, the sheet saves it by itself about two seconds after your last change. The foot of the sheet says **Saved at…**, or what is missing. A ride opened from a template already has a name, but its draft comes about in the same way.
- en l.53
  - avant : Tap **Create a ride** in the team's agenda.
  - après : Tap **Create** in the team's agenda.
- en l.71
  - avant : The foot of the sheet names the name, date and time, start place or groups that are missing. Fix them:
  - après : The foot of the sheet says what is missing: the name, the date and time or the groups. Fix it:

Preuves :

- l.18 : `frontend/src/components/ride/sheet/useRideAutosave.ts:317`, seul le départ du champ du nom (ou **Publier**, ou **Fermer**) crée le brouillon.
- l.53 : `mobile/lib/core/lists/create_split_button.dart:97`.
- l.71 : `frontend/src/api/zod/rides/rides.zod.ts:384`, le lieu de départ est facultatif.

**Affirmations vérifiées**

- l.1 — rôle Organisateur ou Administrateur, sorties et parcours activés : `backend/src/main/java/fr/pedalons/service/ride/RideAccessChecker.java:43`, `:77`.
- l.1 — un brouillon est invisible des membres : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:285`.
- l.5 — **Créer une sortie** dans l'agenda du site : `frontend/src/pages/team/TeamAgendaPage.tsx:88`.
- l.6 — ce qu'une sortie refaite copie, sans logo, images ni pièces jointes : `frontend/src/pages/ride/rideBase.ts:217`, `:219`.
- l.6 — sorties passées, cinq par page : `frontend/src/pages/ride/rideFormData.ts:116`, `:122`.
- l.7 — trois jours et **Autre date** : `frontend/src/pages/ride/rideBase.ts:345`, `frontend/src/components/ride/base/RideBaseScreen.tsx:354`.
- l.7 — même jour et même heure que la source, sinon dimanche 8 h : `frontend/src/pages/ride/rideBase.ts:331`, `:341`.
- l.12 — question sautée sans modèle ni sortie passée ; **Changer de base** jusqu'au brouillon : `frontend/src/pages/ride/CreateRidePage.tsx:141`, `:425`.
- l.16 — trois sections : `frontend/src/components/ride/sheet/RideSheet.tsx:290`, `:307`, `:368`.
- l.18 — nom de 3 à 200 caractères ; pause de deux secondes : `frontend/src/api/zod/rides/rides.zod.ts:11`, `frontend/src/components/ride/sheet/useRideAutosave.ts:103`.
- l.20 — champs d'un groupe, places et capitaine selon l'équipe : `frontend/src/components/ride/form/RideFormFields.tsx:261`, `:286`.
- l.20 — toujours au moins un groupe ; blocs par parcours : `frontend/src/components/ride/form/useRideGroupList.tsx:45`, `frontend/src/components/ride/sheet/RideSheet.tsx:319`.
- l.21 — publication programmée sur un brouillon, publiée seule : `frontend/src/components/ride/form/RideFormFields.tsx:182`, `backend/src/main/java/fr/pedalons/service/publication/PublicationPublishScheduler.java:52`.
- l.27 — question, **Un autre parcours**, parcours d'un autre groupe : `frontend/src/components/ride/sheet/RideSheetBlock.tsx:164`, `frontend/src/components/ride/sheet/SheetRouteAnswers.tsx:53`, `:108`.
- l.29 — parcours proches du départ ; **Utiliser** ferme le panneau : `frontend/src/components/ride/sheet/sheetRoutes.ts:197`, `frontend/src/components/ride/sheet/RouteChoicePanel.tsx:185`.
- l.32 — tracer et proposer comptent à l'enregistrement du parcours, un fichier GPX non : `backend/src/main/java/fr/pedalons/service/route/RouteService.java:661`, `frontend/src/components/ride/sheet/RouteChoicePanel.tsx:498`.
- l.36 — **Changer**, **Retirer le parcours**, groupes sans parcours comptés : `frontend/src/components/ride/sheet/RideSheetBlock.tsx:60`, `:114`, `frontend/src/components/ride/sheet/RideSheetFooter.tsx:165`.
- l.40 — **Retour au départ** et dernières arrivées ; rien n'empêche de publier : `frontend/src/components/ride/sheet/SheetFinishField.tsx:46`, `frontend/src/components/ride/sheet/SheetRouteFinish.tsx:134`.
- l.42-43 — les boutons du recalage et de son refus : `frontend/src/components/ride/sheet/SheetRouteFinish.tsx:161`, `:230`, `:271`, `:289`.
- l.47 — bouton grisé tant que la feuille refuse ; suppression confirmée : `frontend/src/components/ride/sheet/RideSheetFooter.tsx:213`, `frontend/src/components/ride/sheet/RideSheet.tsx:408`.
- l.54 — **Charger un modèle** ; statut du modèle repris : `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:996`, `mobile/lib/features/rides/domain/ride_form.dart:336`.
- l.55 — trois statuts, publication programmée en brouillon : `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:1203`, `:1210`.
- l.56 — champs d'un groupe, places et capitaine selon l'équipe, parcours de l'équipe : `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:1246`, `:1247`, `:524`.
- l.57 — **Créer la sortie** : `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:954`.
- l.67 — seule l'administration de l'équipe modifie ses réglages : `backend/src/main/java/fr/pedalons/service/team/TeamAccessChecker.java:43`.
- l.79 — parcours et capitaines non repris : `frontend/src/pages/ride/CreateRidePage.tsx:438`.
- l.83 — **Réessayer** : `frontend/src/components/ride/sheet/RideSheetFooter.tsx:154`.

**Remarques mineures, non corrigées**

- l.6 — la liste de ce qu'apporte un modèle omet les tags et la visibilité, que la page `ride-templates` cite. Les ajouter ? `frontend/src/pages/ride/rideBase.ts:134`.
- l.6 — l'écran « Sur quelle base » porte aussi le lien « Plusieurs dates ? Préparer un programme ». Le citer ? `frontend/src/components/ride/base/RideBaseScreen.tsx:250`. Rien dans la page ne contredit le programme.
- l.29 — la liste se filtre aussi par distance (« Distance cherchée »). Sans lieu de départ, tous les parcours de l'équipe sont proposés. `frontend/src/components/ride/sheet/RouteChoicePanel.tsx:245`, `:381`.
- l.29 — **Réutiliser** n'est offert qu'à qui peut trier par dernière utilisation : `frontend/src/components/ride/sheet/RouteChoicePanel.tsx:374`.
- l.30 — **Proposer 3 parcours** devient « Proposer 3 parcours de 80 km » dès qu'une distance est connue : `frontend/src/components/ride/sheet/RouteChoicePanel.tsx:452`.
- l.36 — la question sur le parcours retiré vient après l'enregistrement, et seulement si le parcours ne sert nulle part ailleurs : `frontend/src/components/ride/sheet/useSheetRouteRelease.tsx:129`, `:98`.
- l.47 — l'équipe n'est prévenue qu'à la première publication, et si la sortie est à venir (voir `edit-ride`).
- l.75 — « une autre personne » : une publication programmée déclenche le même message (`backend/src/main/java/fr/pedalons/service/ride/RideService.java:618`).
- l.42 — oubli : accepter un recalage crée un parcours, qui compte dans la limite mensuelle (`frontend/src/components/ride/sheet/useSheetRealign.ts:291`, `backend/src/main/java/fr/pedalons/service/route/RouteService.java:661`).

**Défauts du code ou des libellés**

- `rides.sheet.footer.notCreated` (« Le brouillon est enregistré dès que la sortie a un nom. ») reste affiché sur une sortie ouverte depuis un modèle, qui a déjà un nom mais pas de brouillon : `frontend/src/components/ride/sheet/RideSheetFooter.tsx:112`.
- `rides.sheet.footer.field.startPlaceId` (« le lieu de départ ») ne peut pas s'afficher, le champ étant facultatif : `frontend/src/components/ride/sheet/RideSheetFooter.tsx:58`.
- Le champ de la date porte le libellé « Départ » par la clé `startPlace` : `frontend/src/components/ride/form/RideFormFields.tsx:95`.

**Écarts de vocabulaire (site | app)**

- Créer depuis l'agenda : site, Créer une sortie (`list.create.ride`) ; app, Créer (`lists.create`)
- Nombre de places : site, « au plus » (`rides.sheet.group.capacity`) ; app, Places max (`rides.editor.groupMax`)
- Capitaine, en anglais : site, captain (`rides.create.copyLosses`) ; app, Leader (`rides.editor.groupLeader`)
- Groupe sans parcours, en anglais : site, Route to come (`rides.detail.groups.routeToCome`) ; app, Route coming soon (`rides.routeUpcoming`)

## `edit-ride`

**Corrections**

- fr l.20
  - avant : Dans l'application, **Rétablir** la publie directement, et toute l'équipe en est de nouveau prévenue, comme pour une publication.
  - après : Dans l'application, **Rétablir** la publie directement. Dans les deux cas, l'équipe n'est pas prévenue une seconde fois : dites-le vous-même aux personnes inscrites.
- fr l.26
  - avant : - Une sortie supprimée n'est plus visible que pour le rôle Administrateur, qui peut la **Restaurer** ou la **Supprimer définitivement**.
  - après : - Une sortie supprimée n'est plus visible que pour le rôle Administrateur, qui peut la **Restaurer** (**Restaurer la sortie** dans l'application) ou la **Supprimer définitivement**.
- fr l.40
  - avant : | Publier une sortie (ou la publier à l'heure programmée) | Toute l'équipe, pas seulement les personnes inscrites |
  - après : | Publier une sortie à venir pour la première fois (ou la laisser paraître à l'heure programmée) | Toute l'équipe, pas seulement les personnes inscrites |
- fr l.41
  - avant : | Dépublier, supprimer, changer le nom, le texte, les tags, le lieu d'arrivée, un parcours déjà choisi, la vitesse, les places ou la personne capitaine | Personne |
  - après : | Dépublier, supprimer, changer le nom, le texte, les tags, le lieu d'arrivée, un parcours déjà choisi, la vitesse, les places ou la personne capitaine, modifier un brouillon ou une sortie annulée | Personne |
- fr l.43
  - avant : Une notification qui arriverait après le départ de la sortie n'est plus envoyée : elle apparaît seulement dans la boîte de réception, déjà marquée lue. Si l'équipe annonce dans une messagerie ([Annoncer dans une messagerie](/aide/annoncer-dans-une-messagerie)), l'annulation, la publication et tout changement d'heure, de lieu ou de parcours y sont aussi relayés.
  - après : Une fois la sortie partie, plus personne n'est prévenu, même d'un changement enregistré juste avant le départ. Si l'équipe annonce dans une messagerie ([Annoncer dans une messagerie](/aide/annoncer-dans-une-messagerie)), la publication, l'annulation et un changement de l'heure ou du lieu de départ de la sortie y sont aussi relayés ; l'heure d'un seul groupe ou l'arrivée d'un parcours ne le sont pas.
- en l.20
  - avant : In the app, **Reinstate** publishes it straight away, and the whole team is told again, as for a publication.
  - après : In the app, **Reinstate** publishes it straight away. Either way, the team is not told a second time: let the people signed up know yourself.
- en l.26
  - avant : - A deleted ride is only visible to the Administrator role, who can **Restore** it or **Delete permanently**.
  - après : - A deleted ride is only visible to the Administrator role, who can **Restore** it (**Restore the ride** in the app) or **Delete permanently**.
- en l.40
  - avant : | Publish a ride (or let it publish at the scheduled time) | The whole team, not only people signed up |
  - après : | Publish an upcoming ride for the first time (or let it publish at the scheduled time) | The whole team, not only people signed up |
- en l.41
  - avant : | Unpublish, delete, change the name, text, tags, end place, a route already chosen, the speed, the capacity or the captain | Nobody |
  - après : | Unpublish, delete, change the name, text, tags, end place, a route already chosen, the speed, the capacity or the captain, edit a draft or a cancelled ride | Nobody |
- en l.43
  - avant : A notification that would arrive after the ride has left is no longer sent: it only appears in the inbox, already marked read. If the team announces in a chat app ([Announce in a chat app](/help/announce-in-a-chat-app)), the cancellation, the publication and any change of time, place or route are relayed there too.
  - après : Once the ride has left, nobody is told any more, even of a change saved just before the start. If the team announces in a chat app ([Announce in a chat app](/help/announce-in-a-chat-app)), the publication, the cancellation and a change of the ride's own time or start place are relayed there too; the time of one group only or the arrival of a route is not.

Preuves :

- l.20 et l.40 : `backend/src/main/java/fr/pedalons/service/notification/event/RidePublished.java:15`, une seule annonce par sortie ; test `backend/src/test/java/fr/pedalons/service/notification/NotificationPipelineTest.java:197`, et `backend/src/test/java/fr/pedalons/service/notification/NotificationPipelineTest.java:208` pour une sortie passée.
- l.26 : `mobile/lib/features/rides/presentation/widgets/ride_manage_menu.dart:88` et la clé `rides.manage.restore`.
- l.41 : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:708`.
- l.43 : `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:687` (rien après le départ) et `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:492` (ce qui part vers la messagerie).

**Affirmations vérifiées**

- l.1 — droits de modification : `backend/src/main/java/fr/pedalons/service/ride/RideAccessChecker.java:86`.
- l.5 — **Modifier** sur le site, crayon **Modifier la sortie** dans l'app : `frontend/src/components/publication/EditMenuButton.tsx:31`, `mobile/lib/features/rides/presentation/pages/ride_detail_page.dart:643`.
- l.7 — libellés du pied de page selon le statut ; brouillon enregistré seul : `frontend/src/components/ride/sheet/RideSheetFooter.tsx:79`, `:117`, `frontend/src/pages/ride/EditRidePage.tsx:68`.
- l.7 — **Enregistrer** dans l'app : `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:955`.
- l.11 — inscriptions supprimées et confirmation, des deux côtés : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:692`, `frontend/src/components/ride/form/useRideGroupList.tsx:63`, `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:639`.
- l.15 — annulation confirmée, site et app : `frontend/src/components/publication/PublicationHeader.tsx:106`, `mobile/lib/features/rides/presentation/widgets/ride_manage_menu.dart:127`.
- l.16 — annulée : visible, sans inscription : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:285`, `backend/src/main/java/fr/pedalons/service/ride/RideService.java:895`.
- l.20 — statut après restauration : brouillon sur le site, publiée dans l'app : `frontend/src/components/publication/usePublicationStatusActions.tsx:210`, `mobile/lib/features/rides/presentation/widgets/ride_manage_menu.dart:169`.
- l.24 — dépublier ne prévient personne : `backend/src/main/java/fr/pedalons/service/notification/NotificationPublisher.java:149`.
- l.25 — supprimer ne prévient personne : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:837`.
- l.26 — sortie supprimée visible du seul rôle Administrateur ; effacement définitif : `backend/src/main/java/fr/pedalons/service/common/IncludeDeletedService.java:20`, `backend/src/main/java/fr/pedalons/service/ride/RideService.java:844`.
- l.30 — personnes inscrites et encore membres, heure de leur groupe : `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:347`, `:376`.
- l.34 — annuler une sortie publiée : `backend/src/main/java/fr/pedalons/service/notification/NotificationPublisher.java:148`.
- l.35 à 38 — lieu : tout le monde ; heure : groupes décalés ; parcours arrivé : son groupe : `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:449`, `:415`, `:433`.
- l.43 — 5 minutes, modifications regroupées, changement annulé ignoré : `backend/src/main/resources/application.properties:859`, `backend/src/main/java/fr/pedalons/service/notification/NotificationPublisher.java:116`, `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:445`.
- l.53 — rien n'est écrasé ; **Recharger** et **Recharger la sortie** : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:622`, `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:761`.
- l.57 — parcours listés puis ouverts après confirmation : `frontend/src/components/visibility/useVisibilityAlignment.tsx:103`, `mobile/lib/features/rides/presentation/pages/ride_editor_page.dart:863`.
- l.61 — restauration d'une sortie supprimée refusée : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:877`.

**Remarques mineures, non corrigées**

- l.34 — une sortie rétablie puis annulée une seconde fois ne prévient plus personne (même clé unique, `backend/src/main/java/fr/pedalons/service/notification/event/RideCancelled.java:15`). Faut-il le dire ? Est-ce voulu ?
- l.30 — la personne qui fait le changement n'est jamais prévenue, même inscrite : `backend/src/main/java/fr/pedalons/service/notification/NotificationDispatchService.java:337`. Le préciser ?
- l.30 — l'annulation, le changement et le groupe retiré partent aussi par e-mail si le serveur l'active ; réglage éteint par défaut (`backend/src/main/resources/application.properties:852`, `backend/src/main/java/fr/pedalons/enums/NotificationType.java:27`). La valeur en production n'est pas connue ici.
- l.39 — une personne déjà réinscrite à un autre groupe n'est pas prévenue : `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:511`.
- l.41 — retirer un parcours, changer la visibilité ou la pratique ne prévient personne non plus ; compléter la liste ? `backend/src/main/java/fr/pedalons/service/ride/RideService.java:710`.

**Défauts du code ou des libellés**

- Une sortie rétablie n'est annoncée à personne, et une seconde annulation non plus : les personnes inscrites gardent en tête la première annulation. Conséquence de la clé unique, à confirmer comme voulue.

**Écarts de vocabulaire (site | app)**

- Rouvrir une sortie annulée : site, Restaurer la sortie (`rides.detail.actions.uncancel`) ; app, Rétablir (`rides.manage.reinstate`)
- Sortir de la corbeille : site, Restaurer (`actions.restore`) ; app, Restaurer la sortie (`rides.manage.restore`)
- Supprimer : site, Supprimer (`actions.delete`) ; app, Supprimer la sortie (`rides.manage.delete`)
- Enregistrer une sortie publiée : site, Publier les modifications (`rides.sheet.footer.publishChanges`) ; app, Enregistrer (`rides.editor.save`)
- Version périmée : site, Recharger (`rides.sheet.footer.reload`) ; app, Recharger la sortie (`rides.editor.conflictReload`)

## `ride-templates`

**Corrections**

- fr l.1
  - avant : pour créer une sortie depuis un modèle, l'équipe doit aussi avoir activé les sorties et les parcours.
  - après : pour créer une sortie depuis un modèle, ou pour ouvrir les modèles dans l'application, l'équipe doit aussi avoir activé les sorties et les parcours.
- fr l.6
  - avant : Touchez **Créer un modèle**.
  - après : Touchez **Créer un modèle** (**Créer** dans l'application).
- fr l.32
  - avant : - Le numéro du modèle augmente de un dès qu'une sortie est créée depuis lui, c'est-à-dire dès que son brouillon a un nom, quel que soit le nom gardé ensuite.
  - après : - Le numéro du modèle augmente de un dès qu'une sortie est créée depuis lui, c'est-à-dire dès que son brouillon existe, quel que soit le nom gardé ensuite.
- en l.1
  - avant : to create a ride from a template, the team must also have rides and routes turned on.
  - après : to create a ride from a template, or to open the templates in the app, the team must also have rides and routes turned on.
- en l.6
  - avant : Tap **Create a template**.
  - après : Tap **Create a template** (**Create** in the app).
- en l.9
  - avant : If you wish, set the **Number of the next ride** (see below), then tap **Create Template** (**Save** in the app).
  - après : If you wish, set the **Number of the next ride** (**Next ride number** in the app; see below), then tap **Create Template** (**Save** in the app).
- en l.32
  - avant : - The template's number goes up by one as soon as a ride is created from it, that is, as soon as its draft has a name, whatever name is kept afterwards.
  - après : - The template's number goes up by one as soon as a ride is created from it, that is, as soon as its draft exists, whatever name is kept afterwards.

Preuves :

- l.1 : `mobile/lib/features/rides/presentation/widgets/templates/ride_template_gate.dart:93`.
- l.6 : `mobile/lib/core/lists/list_toolbar.dart:41`.
- l.9 (anglais) : `mobile/lib/features/rides/presentation/pages/ride_template_editor_page.dart:471`.
- l.32 : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:410`.

**Affirmations vérifiées**

- l.1 — rôle requis ; un modèle n'a ni parcours, ni capitaine, ni date : `backend/src/main/java/fr/pedalons/service/ridetemplate/RideTemplateAccessChecker.java:40`, `backend/src/main/java/fr/pedalons/service/ridetemplate/RideTemplateService.java:119`.
- l.5 — **Gérer**, roue dentée sur téléphone, **Modèles de sortie** : `frontend/src/components/team/TeamLayout.tsx:154`, `frontend/src/components/team/TeamAdminLayout.tsx:60`, `mobile/lib/features/teams/presentation/pages/team_admin_page.dart:123`.
- l.8 — champs d'un groupe, places selon l'équipe : `frontend/src/components/ridetemplate/RideTemplateEditor.tsx:261`, `mobile/lib/features/rides/presentation/pages/ride_template_editor_page.dart:571`.
- l.9 — **Enregistrer** dans l'app : `mobile/lib/features/rides/presentation/pages/ride_template_editor_page.dart:409`.
- l.15 — menu d'une sortie qui n'est pas un brouillon, et bouton des sorties récentes : `frontend/src/pages/ride/RideDetailPage.tsx:374`, `frontend/src/components/ride/base/RideBaseScreen.tsx:300`.
- l.17 — #47 donne un modèle dont la suivante est #48, sortie rattachée : `frontend/src/pages/ride/rideBase.ts:256`, `frontend/src/components/ridetemplate/SaveAsTemplateModal.tsx:130`, `backend/src/main/java/fr/pedalons/service/ride/RideService.java:440`.
- l.21 — « Ce sera la sortie #n », « Sans numéro » : `frontend/src/components/ride/base/RideBaseScreen.tsx:235`.
- l.22 — carte et panneau ouvrent la feuille au dimanche 8 h : `frontend/src/components/ridetemplate/RideTemplateCard.tsx:77`, `frontend/src/components/team/dashboard/TemplatesPanel.tsx:54`, `frontend/src/pages/ride/CreateRidePage.tsx:295`.
- l.23 — geste du modèle dans l'app : `mobile/lib/features/rides/presentation/widgets/templates/ride_template_menu.dart:72`.
- l.25 — brouillon sur le site, statut du modèle dans l'app : `frontend/src/pages/ride/CreateRidePage.tsx:313`, `mobile/lib/features/rides/domain/ride_form.dart:336`.
- l.31 — « Nom #42 », ou le nom seul : `frontend/src/pages/ride/rideBase.ts:98`, `mobile/lib/features/rides/domain/ride_form.dart:332`.
- l.32 — un brouillon supprimé ne fait pas redescendre le numéro : `backend/src/main/java/fr/pedalons/service/ride/RideService.java:833`.
- l.34 — corriger le numéro ne touche pas les sorties créées : `backend/src/main/java/fr/pedalons/service/ridetemplate/RideTemplateService.java:151`.
- l.38 — crayon, corbeille, confirmation : `frontend/src/components/ridetemplate/RideTemplateCard.tsx:103`, `:112`, `frontend/src/pages/ridetemplate/RideTemplateListPage.tsx:208`, `mobile/lib/features/rides/presentation/widgets/templates/ride_template_menu.dart:89`.
- l.48 — homonyme signalé sans bloquer : `frontend/src/components/ridetemplate/SaveAsTemplateModal.tsx:192`.
- l.56 — 50 premiers modèles, par nom : `frontend/src/pages/ride/rideFormData.ts:114`, `backend/src/main/java/fr/pedalons/repository/ridetemplate/RideTemplateRepository.java:46`.

**Remarques mineures, non corrigées**

- l.19-23 — la page « Programme » (une sortie en brouillon par date, 26 au plus) est une façon de plus de créer depuis un modèle, sur le site. Elle ne contredit aucune phrase : numéros à la suite, ni parcours ni capitaine, personne n'est prévenu. Faut-il la citer ? `frontend/src/components/team/TeamAdminLayout.tsx:65`, `frontend/src/components/ridetemplate/RideTemplateCard.tsx:91`, `backend/src/main/java/fr/pedalons/service/ride/RideService.java:284`, `:339`, `backend/src/main/java/fr/pedalons/dto/ridetemplates/request/RideSeriesRequest.java:30`.
- l.7 — le formulaire demande aussi un statut, que la page ne cite qu'à la l.25 : `frontend/src/components/ridetemplate/RideTemplateEditor.tsx:175`, `mobile/lib/features/rides/presentation/pages/ride_template_editor_page.dart:543`.
- l.22 — le panneau **Créer depuis un modèle** existe aussi dans l'app, où il ouvre l'éditeur : `mobile/lib/features/teams/presentation/widgets/dashboard/dashboard_admin.dart:46`, `:94`.
- l.33 — vrai seulement si le modèle est parmi les 50 premiers ; sinon la copie garde l'ancien nom et n'est pas rattachée : `frontend/src/pages/ride/CreateRidePage.tsx:326`.
- l.36 — « puis confirmez » ne vaut que pour la suppression ; couper la phrase ?
- l.52 — deux messages existent : si le numéro a pu être remis, la suite est déjà juste : `frontend/src/components/ridetemplate/SaveAsTemplateModal.tsx:151`. « Peut reprendre » reste vrai.

**Défauts du code ou des libellés**

- Un groupe ajouté à un modèle sur le site s'appelle « Groupe n » même en anglais, texte écrit en dur : `frontend/src/components/ridetemplate/RideTemplateEditor.tsx:70`.

**Écarts de vocabulaire (site | app)**

- Créer un modèle : site, Créer un modèle (`list.create.template`) ; app, Créer (`lists.create`)
- Valider un nouveau modèle : site, Créer le modèle (`rideTemplates.create.button`) ; app, Enregistrer (`rides.editor.save`)
- Numéro suivant, en anglais : site, Number of the next ride (`rideTemplates.form.nextNumber.label`) ; app, Next ride number (`rides.templates.nextNumber`)
- Tags dans les aides du site : site, « étiquettes » (`rides.saveAsTemplate.hint`, `rides.base.recent.hint`) ; app, Tags (`rides.editor.tags`)

## `organize-trip`

**Corrections**

- Aucune : le code ne contredit aucune phrase.

**Affirmations vérifiées**

- l.1 — rôle, voyages et parcours activés : `backend/src/main/java/fr/pedalons/service/trip/TripAccessChecker.java:42`, `:76`.
- l.5 — bouton et flèche, site et app : `frontend/src/pages/team/TeamAgendaPage.tsx:83`, `:94`, `mobile/lib/core/lists/create_split_button.dart:97`, `:112`.
- l.6-8 — champs et **Créer le voyage** : `frontend/src/components/trip/TripEditor.tsx:371`, `frontend/src/pages/trip/CreateTripPage.tsx:115`, `mobile/lib/features/trips/presentation/pages/trip_editor_page.dart:772`.
- l.12 — brouillon et une première étape par défaut : `frontend/src/pages/trip/CreateTripPage.tsx:66`, `:69`, `mobile/lib/features/trips/domain/trip_form.dart:182`.
- l.12 — **Ajouter une étape** : `frontend/src/components/trip/TripEditor.tsx:361`, `mobile/lib/features/trips/presentation/pages/trip_editor_page.dart:1028`.
- l.18 — 25 km/h sans vitesse : `backend/src/main/java/fr/pedalons/service/weather/RideWeatherCalculator.java:30`, `backend/src/main/java/fr/pedalons/service/weather/TripWeatherPlans.java:115`.
- l.19 — **Créer un lieu** dans le choix, site et app : `frontend/src/components/common/PlaceSelect.tsx:197`, `mobile/lib/features/rides/presentation/widgets/editor/place_picker.dart:54`.
- l.20 — **Créer un parcours** sur le site ; pas de météo sans parcours : `frontend/src/components/route/RoutePickerModal.tsx:240`, `backend/src/main/java/fr/pedalons/service/weather/RideWeatherCalculator.java:327`.
- l.21 — description de l'étape dans sa vue, celle du voyage sous **Tous** : `frontend/src/pages/trip/TripDetailPage.tsx:512`, `:517`.
- l.23 — même heure, jour suivant : `frontend/src/components/trip/TripEditor.tsx:289`, `mobile/lib/features/trips/domain/trip_form.dart:252`.
- l.23 — les flèches échangent les dates : `frontend/src/components/trip/TripEditor.tsx:317`, `mobile/lib/features/trips/presentation/pages/trip_editor_page.dart:492`.
- l.23 — parcours d'ensemble utilisé seulement sans étape : `frontend/src/pages/trip/tripDetailData.ts:76`, `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:183`.
- l.29 — **Publier à la main** sans date : `mobile/lib/features/rides/presentation/widgets/editor/publish_at_field.dart:52`.
- l.29 — statut après restauration : brouillon sur le site, publié dans l'app : `frontend/src/components/publication/usePublicationStatusActions.tsx:210`, `mobile/lib/features/trips/presentation/widgets/trip_manage_menu.dart:170`.
- l.29 — un voyage annulé n'accepte plus d'inscription : `backend/src/main/java/fr/pedalons/service/trip/TripAccessChecker.java:91`.
- l.37 — parcours rendus non répertoriés après confirmation : `backend/src/main/java/fr/pedalons/service/common/RouteVisibilityCompatibility.java:66`, `:142`.
- l.39 — date de publication à venir : `frontend/src/components/trip/TripEditor.tsx:112`, `mobile/lib/features/trips/domain/trip_form.dart:293`.

**Remarques mineures, non corrigées**

- l.27-29 — la page ne dit pas qui est prévenu. Toute l'équipe à la première publication, les personnes inscrites à l'annulation, et personne pour un changement de date, d'étape ou de parcours, à la différence d'une sortie. L'ajouter ? `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:275`, `:280`, `backend/src/main/java/fr/pedalons/service/trip/TripService.java:494`.
- l.29 — comme pour une sortie, un voyage rétabli n'est pas annoncé une seconde fois : `backend/src/main/java/fr/pedalons/service/notification/event/TripPublished.java:15`. La page ne dit pas le contraire.
- l.21 — un voyage d'une seule étape n'a pas de barre : la description de l'étape se lit en ouvrant sa carte. Le préciser ? `frontend/src/pages/trip/TripDetailPage.tsx:390`, `:512`.
- l.1 — « paramètres de l'équipe » ici, « réglages de l'équipe » dans `create-ride` ; le bouton du site et de l'app dit « Paramètres » (`teams.admin.tabs.settings`, `teams.manage.settings`). Choisir un seul mot ?

**Défauts du code ou des libellés**

- À vérifier en lançant le code : la publication programmée change le statut du voyage, pas celui de ses étapes, qui resteraient en brouillon. `backend/src/main/java/fr/pedalons/repository/common/AllPublicationRepository.java:49`, alors que la publication à la main les change (`backend/src/main/java/fr/pedalons/service/trip/TripService.java:515`) et que le calendrier transmet le statut de l'étape (`backend/src/main/java/fr/pedalons/service/calendar/CalendarService.java:517`).

**Écarts de vocabulaire (site | app)**

- Titre : site, Titre du voyage (`trips.create.form.title.label`) ; app, Nom (`rides.editor.name`)
- Parcours du voyage entier : site, Parcours global (`trips.create.form.route.label`) ; app, Parcours d'ensemble (`trips.editor.route`)
- Rouvrir un voyage annulé : site, Restaurer le voyage (`trips.detail.actions.uncancel`) ; app, Rétablir (`trips.manage.reinstate`)
- Sortir de la corbeille : site, Restaurer (`actions.restore`) ; app, Restaurer le voyage (`trips.manage.restore`)
- Lieux, en anglais : site, Start Location, End Location (`trips.create.form.stages.*Place.label`) ; app, Start place, Finish place (`rides.editor.startPlace`, `rides.editor.endPlace`)

## `write-post`

**Corrections**

- fr l.5
  - avant : Ouvrez **Publications** dans l'équipe, puis touchez **Créer une publication**.
  - après : Ouvrez **Publications** dans l'équipe, puis touchez **Créer une publication** (**Créer** dans l'application).
- fr l.7
  - avant : Sur le site, une barre d'outils propose les titres, le gras, l'italique, les listes, la citation et le lien.
  - après : Une barre d'outils propose les titres, le gras, l'italique, les listes, la citation et le lien.
- fr l.9
  - avant : Cochez **Publier au nom de…** pour signer au nom de l'équipe : le public voit l'équipe, pas votre nom (le rôle Administrateur sait toujours qui a écrit).
  - après : Choisissez la signature avec **Publier au nom de…** : cochée, l'option montre aux membres l'équipe, pas votre nom (le rôle Administrateur sait toujours qui a écrit) ; décochée, ils voient votre nom. Hors de l'équipe, votre nom n'est jamais montré.
- fr l.31
  - avant : Le menu propose aussi **Publier** pour un brouillon, **Dépublier** (elle redevient un brouillon), **Annuler la publication** (elle reste lisible, marquée annulée, et **Réactiver**, **Rétablir** dans l'application, la remet en ligne) et **Supprimer**. Une publication supprimée disparaît des listes, et le rôle Administrateur peut la **Restaurer**.
  - après : Le menu propose aussi **Publier** pour un brouillon, **Dépublier** (elle redevient un brouillon), **Annuler la publication** (elle reste lisible, marquée annulée, et **Réactiver**, **Rétablir** dans l'application, la remet en ligne) et **Supprimer** (**Supprimer la publication** dans l'application). Une publication supprimée n'est plus visible que pour le rôle Administrateur, qui peut la **Restaurer** (**Restaurer la publication** dans l'application).
- en l.5
  - avant : Open **Posts** in the team, then tap **Create a post**.
  - après : Open **Posts** in the team, then tap **Create a post** (**Create** in the app).
- en l.7
  - avant : On the website, a toolbar offers headings, bold, italics, lists, quotes and links.
  - après : A toolbar offers headings, bold, italics, lists, quotes and links.
- en l.9
  - avant : Tick **Post on behalf of…** to sign in the team's name: the public sees the team, not your name (the Administrator role always knows who wrote it).
  - après : Choose the signature with **Post on behalf of…**: ticked, members see the team, not your name (the Administrator role always knows who wrote it); unticked, they see your name. Your name is never shown outside the team.
- en l.31
  - avant : On the post, tap **Edit** then **Save changes**. The menu also offers **Publish** for a draft, **Unpublish** (it becomes a draft again), **Cancel the post** (it stays readable, marked cancelled, and **Reactivate**, **Reinstate** in the app, puts it back online) and **Delete**. A deleted post leaves the lists, and the Administrator role can **Restore** it.
  - après : On the post, tap **Edit** then **Save changes** (**Save** in the app). The menu also offers **Publish** for a draft, **Unpublish** (it becomes a draft again), **Cancel the post** (it stays readable, marked cancelled, and **Reactivate**, **Reinstate** in the app, puts it back online) and **Delete** (**Delete post** in the app). A deleted post is only visible to the Administrator role, which can **Restore** it (**Restore post** in the app).

Preuves :

- l.5 : `mobile/lib/features/teams/presentation/pages/team_home_page.dart:283`.
- l.7 : `mobile/lib/features/rides/presentation/widgets/editor/rich_markdown_editor_field.dart:544`, l'app a la même barre.
- l.9 : `backend/src/main/java/fr/pedalons/service/post/PostAuthorLookup.java:67`.
- l.31 : `backend/src/main/java/fr/pedalons/service/common/PublicationService.java:566`, `mobile/lib/features/posts/presentation/widgets/post_manage_menu.dart:104`, `mobile/lib/features/posts/presentation/pages/post_editor_page.dart:488`.

**Affirmations vérifiées**

- l.1 — rôle Organisateur ou Administrateur, publications activées : `backend/src/main/java/fr/pedalons/service/post/PostAccessChecker.java:36-41`
- l.5 — bouton du site : `frontend/src/pages/team/TeamPostsPage.tsx:67` et `88`
- l.6, l.7 — « Titre », « Description » sur le site, « Texte » dans l'app : `frontend/src/components/post/PostEditor.tsx:101`, `122` ; `mobile/lib/features/posts/presentation/pages/post_editor_page.dart:529`, `550`
- l.7 — outils du site : `frontend/src/components/common/MarkdownEditor.tsx:329-350`
- l.8 — les trois visibilités sont acceptées dans toute équipe : `backend/src/main/java/fr/pedalons/service/common/ContentVisibilityRules.java:54-58`
- l.8 — équipe privée, contenu lisible par lien : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:448-453` ; hors des listes : `437-447` ; hors des moteurs de recherche : `232-234`
- l.10 — boutons de création : `frontend/src/pages/post/CreatePostPage.tsx:93`, `mobile/lib/features/posts/presentation/pages/post_editor_page.dart:487`
- l.16 — bouton Image du site : `frontend/src/components/common/tiptap/ImageUploadControl.tsx:53` ; glisser et coller : `frontend/src/components/common/MarkdownEditor.tsx:194-208`
- l.16 — « Ajouter une image » de l'app l'insère dans le texte : `mobile/lib/features/rides/presentation/widgets/editor/ride_media_section.dart:113`, et `addImageFromSection` employé à `mobile/lib/features/posts/presentation/pages/post_editor_page.dart:572`
- l.18 — pièces jointes : `frontend/src/components/common/MediaEditor.tsx:250`, `319` ; téléchargement sous la publication : `frontend/src/components/common/MediaDisplay.tsx:37-58`, `mobile/lib/features/posts/presentation/pages/post_detail_page.dart:215`
- l.24 — en ligne dès l'enregistrement, même avec une date à venir (aucune condition sur la date) : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:455` ; champs : `frontend/src/components/post/PostEditor.tsx:165-183`, `mobile/lib/features/posts/presentation/pages/post_editor_page.dart:672` et `680`
- l.25 — publication automatique chaque minute, la date devient celle de la publication : `backend/src/main/java/fr/pedalons/service/publication/PublicationPublishScheduler.java:52` et `61-63`
- l.25 — croix et « Publier à la main » : `mobile/lib/features/rides/presentation/widgets/editor/publish_at_field.dart:51-54`
- l.27 — date passée refusée par les deux écrans : `frontend/src/components/post/PostEditor.tsx:65-72`, `mobile/lib/features/posts/domain/post_form.dart:137-146`
- l.31 — Publier, Dépublier, Annuler, Réactiver ou Rétablir, selon le statut : `frontend/src/pages/post/PostDetailPage.tsx:212-236`, `mobile/lib/features/posts/presentation/widgets/post_manage_menu.dart:56-64`
- l.31 — annulée, elle reste lisible : `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:285`, `455`
- l.39 — refus de l'éditeur de l'app : `mobile/lib/features/posts/presentation/pages/post_editor_page.dart:102-104`
- l.43 — bouton grisé sur le site : `frontend/src/components/post/PostEditor.tsx:201` ; actif dans l'app, champ signalé : `mobile/lib/features/posts/presentation/pages/post_editor_page.dart:385-390`, `531-533`

**Remarques mineures, non corrigées**

- l.8 — « sans aucune liste » : les membres de l'équipe privée la voient bien dans la liste de l'équipe (`backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:282-286`). La phrase reprend le texte de l'écran (`visibility.privateTeamHint`). Ajouter « pour les personnes hors de l'équipe » ?
- l.8 — la page n'explique pas les trois visibilités dans une équipe qui n'est pas privée : « Non répertorié » y est lisible par lien et absent des listes pour qui n'est pas membre (`backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:433-457`). Faut-il une phrase ?
- l.25 — « retire la date, qui affiche alors **Publier à la main** » : c'est la ligne qui l'affiche, pas la date. Proposé : « retire la date, et la ligne affiche alors ». L'anglais est juste.
- l.31 — dans l'app, « Modifier » est une icône de crayon, et les autres gestes sont derrière « ⋯ » (`mobile/lib/features/posts/presentation/pages/post_detail_page.dart:139-156`).
- l.31 — **Supprimer définitivement** existe aussi pour une publication supprimée (`frontend/src/pages/post/PostDetailPage.tsx:246-249`) ; la page des annonces le dit, celle-ci non.
- l.25 — oubli : les rôles Organisateur et Administrateur voient le brouillon (`backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:302`).

**Défauts du code ou des libellés**

- Le serveur ne refuse pas une date de publication programmée déjà passée, seuls les écrans le font (`backend/src/main/java/fr/pedalons/service/post/PostService.java:90-94`) : la publication paraîtrait dans la minute.
- L'aide de l'option de signature dit « Le public voit la signature de l'équipe, pas votre nom » (`posts.form.signedAsTeam.hint`, `posts.editor.signedAsTeamHint`), alors que le public ne voit jamais le nom : même imprécision que la page.

**Écarts de vocabulaire (site | app)**

- texte : site, Description (`form.description`) ; app, Texte (`posts.editor.body`)
- fichier joint : site, Ajouter une pièce jointe (`attachments.add`) ; app, Ajouter un fichier (`rides.editor.attachmentAdd`)
- date : site, Date et heure (`posts.create.dateTimeLabel`) ; app, Date de la publication et Heure (`posts.editor.date`, `rides.editor.time`)
- remettre en ligne : site, Réactiver (`posts.detail.actions.uncancel`) ; app, Rétablir (`posts.manage.reinstate`)
- supprimer, restaurer : site, Supprimer, Restaurer (`actions.delete`, `actions.restore`) ; app, Supprimer la publication, Restaurer la publication (`posts.manage.delete`, `posts.manage.restore`)
- créer, depuis la liste : site, Créer une publication (`list.create.post`) ; app, Créer (`lists.create`)
- enregistrer (anglais) : site, Save changes (`actions.save`) ; app, Save (`routes.editor.save`)
- créer (anglais) : site, Create Post (`posts.create.submit`) ; app, Create post (`posts.editor.create`)
- date passée (anglais) : site, Publish date must be in the future (`form.publishAt.futureRequired`) ; app, The publication date must be in the future (`rides.editor.publishAtPast`)

## `retouch-route`

**Corrections**

- fr l.26
  - avant : Touchez une proposition pour la voir sur la carte ;
  - après : Touchez une proposition (dans l'application, faites glisser jusqu'à elle) pour la voir sur la carte ;
- en l.26
  - avant : Tap a suggestion to see it on the map;
  - après : Tap a suggestion (in the app, swipe to it) to see it on the map;
- en l.35
  - avant : tap **Save changes**.
  - après : tap **Save changes** (**Save** in the app).
- en l.43
  - avant : The **Adjust** line of the menu stays greyed out while the route is being analysed:
  - après : The **Adjust** line of the menu (**Retouch** in the app) stays greyed out while the route is being analysed:

Preuves :

- l.26 : `mobile/lib/features/routes/presentation/pages/route_retouch_page.dart:831`.
- l.35 (anglais) : `mobile/lib/features/routes/presentation/pages/route_editor_page.dart:1001`.
- l.43 (anglais) : `mobile/lib/features/routes/presentation/widgets/route_manage_menu.dart:439`.

**Affirmations vérifiées**

- l.1 — rôle Organisateur ou Administrateur, parcours activés : `backend/src/main/java/fr/pedalons/service/router/PlannerAccess.java:40`, `backend/src/main/java/fr/pedalons/service/route/RouteAccessChecker.java:38-49`
- l.3 — rien avant la fin de l'analyse : `backend/src/main/java/fr/pedalons/service/route/network/RouteRetouchService.java:484-495` ; ni sans le générateur : `130-140` ; ni pour un parcours supprimé : `127-129`, `221-223`
- l.8 — menu du site, rubrique Tracé : `frontend/src/pages/route/RouteDetailPage.tsx:278-279`, `frontend/src/components/routeRetouch/RouteRetouchMenuItems.tsx:51-60` ; app : `mobile/lib/features/routes/presentation/pages/route_detail_page.dart:400`, `mobile/lib/features/routes/presentation/widgets/route_manage_menu.dart:150`, `440-441`
- l.9 — nombre sur le site, curseur dans l'app, bornes sous le nom du champ, petit écart exigé : `frontend/src/components/routeRetouch/RouteRetouchModal.tsx:279-304`, `mobile/lib/features/routes/presentation/pages/route_retouch_page.dart:613-645`
- l.10, l.20 — « Proposer » : `frontend/src/components/routeRetouch/RouteRetouchModal.tsx:483`, `mobile/lib/features/routes/presentation/pages/route_retouch_page.dart:443`
- l.19 — carte ou lieu de l'équipe : `frontend/src/components/routeRetouch/RouteRetouchModal.tsx:315-329`, `mobile/lib/features/routes/presentation/pages/route_retouch_page.dart:666-705`
- l.26 — distance avant et après, dénivelé, part gardée : `frontend/src/components/routeRetouch/RetouchedRouteCard.tsx:79-101`, `mobile/lib/features/routes/presentation/pages/route_retouch_page.dart:1004-1035`
- l.26 — « Autres propositions » : `frontend/src/components/routeRetouch/RouteRetouchModal.tsx:419`, `mobile/lib/features/routes/presentation/pages/route_retouch_page.dart:820`
- l.32, l.37 — proposer n'enregistre rien et ne compte pas : `backend/src/main/java/fr/pedalons/service/route/network/RouteRetouchService.java:207-416` ne fait que vérifier la place restante (`214`)
- l.34 — nouveau parcours, « (retouché) », puis « Créer le parcours » : `frontend/src/components/routeRetouch/RouteRetouchModal.tsx:236-242`, `frontend/src/pages/route/CreateRoutePage.tsx:124` ; app `mobile/lib/features/routes/presentation/pages/route_editor_page.dart:1000`
- l.35 — « Remplacer le tracé », seulement avec le droit de modifier : `frontend/src/pages/route/RouteDetailPage.tsx:403-409`
- l.35 — le tracé du parcours est remplacé sur place, et les sorties qui l'emploient recalculées : `backend/src/main/java/fr/pedalons/service/route/RouteService.java:819-828`, `849-852`
- l.37 — enregistrer compte : `backend/src/main/java/fr/pedalons/service/route/RouteService.java:563-566`, `845-848` ; une proposition vaut un tracé dessiné : `backend/src/main/java/fr/pedalons/common/planner/PlannerState.java:38-41`
- l.43 — ligne grisée avec sa raison : `frontend/src/components/routeRetouch/RouteRetouchMenuItems.tsx:29-42`, `mobile/lib/features/routes/presentation/widgets/route_manage_menu.dart:163-173`
- l.47 — messages : `frontend/src/lib/routeRetouch.ts:170-181`, `264-272`
- l.55 — retouche refusée quand le mois est épuisé : `backend/src/main/java/fr/pedalons/service/route/network/RouteRetouchService.java:214` ; 20 par mois pour une équipe : `backend/src/main/resources/application.properties:215` ; reprise le 1er du mois, dans le fuseau de l'équipe : `backend/src/main/java/fr/pedalons/service/limits/PlannerQuota.java:222-225`
- l.59 — 30 demandes par 15 minutes et par personne, communes avec le générateur : `backend/src/main/resources/application.properties:515-516`, `backend/src/main/java/fr/pedalons/service/route/network/RouteRetouchService.java:323`, `backend/src/main/java/fr/pedalons/service/route/network/RouteGeneratorService.java:98`

**Remarques mineures, non corrigées**

- l.14 — « un peu plus d'une fois sur deux » : mesure reprise du texte de l'écran (`routeRetouch.resize.shortenHint`), que le code ne permet pas de vérifier. Le chiffre est-il toujours bon ?
- l.22 — les trois noms ne s'affichent que pour une arrivée déplacée (`backend/src/main/java/fr/pedalons/enums/RetouchVariant.java`) ; ce que chacun garde vraiment est décidé par le moteur, hors de ce dépôt.
- l.26 — « jusqu'à trois » vient du moteur (`backend/src/main/java/fr/pedalons/service/route/network/RouteRetouchService.java:170`), pas d'une constante d'ici. Le site et l'app le supposent seulement.
- l.26 — sur le site, ces noms sont dans le panneau **Légende** de la carte, et le premier devient « Tracé actuel et autres propositions » dès qu'il y en a plusieurs (`frontend/src/components/routeRetouch/RouteRetouchMap.tsx:203-210`). Le préciser ?
- l.35 — « s'il n'a qu'un seul tracé » : un parcours à plusieurs tracés ne se retouche pas du tout (`backend/src/main/java/fr/pedalons/service/route/network/RouteRetouchService.java:480-482`), la condition ne peut donc pas se rencontrer ici. La retirer, ou dire plutôt l.3 qu'un tel parcours ne se retouche pas ?
- l.47 — **Ouvrir le générateur** n'est pas proposé quand l'arrivée est trop loin d'une voie praticable, un des trois cas cités (`frontend/src/lib/routeRetouch.ts:184-192`, `frontend/src/components/routeRetouch/RouteRetouchModal.tsx:376-380`).
- l.51 — quand l'arrivée est hors de la carte couverte, la poser « un peu plus loin » n'aide pas. Séparer les deux cas ?
- l.55 — l'import d'un fichier GPX reste possible quand le mois est épuisé (`backend/src/main/java/fr/pedalons/service/route/RouteService.java:645-668`). À rappeler ici ?

**Défauts du code ou des libellés**

- En anglais, l'app nomme la même action "Retouch" dans le menu grisé (`routes.manage.retouch`) et "Adjust" dans le titre de l'écran (`routeRetouch.title`).
- En anglais, "proposal" et "suggestion" se mêlent : "Current track and other proposals" à côté de "Other suggestions" (`routeRetouch.legend.originalAndOthers`, `routeRetouch.more`), "{} proposals" dans l'app (`routeRetouch.count`).

**Écarts de vocabulaire (site | app)**

- accès : site, menu à côté de Modifier (`aria.manageActions`) ; app, Gérer le parcours (`routes.manage.menuTitle`)
- action grisée (anglais) : site, Adjust (`routeRetouch.menu`) ; app, Retouch (`routes.manage.retouch`)
- enregistrer (anglais) : site, Save changes (`actions.save`) ; app, Save (`routes.editor.save`)

## `places-tags-pages`

**Corrections**

- fr l.51
  - avant : Un Organisateur ne voit que **Lieux**, les modèles de sortie et les signalements.
  - après : Un Organisateur ne voit que **Lieux**, les modèles de sortie, les signalements et, sur le site, **Programme**.
- en l.45
  - avant : To edit a page, tap the pencil on its row, then **Save changes**.
  - après : To edit a page, tap the pencil on its row, then **Save changes** (**Save** in the app).
- en l.51
  - avant : An Organizer sees only **Places**, the ride templates and the reports.
  - après : An Organizer sees only **Places**, the ride templates, the reports and, on the site, **Programme**.

Preuves :

- l.51 : `frontend/src/components/team/TeamAdminLayout.tsx:63`, onglet ouvert au rôle Organisateur.
- l.45 (anglais) : `mobile/lib/features/teams/presentation/pages/team_page_editor_page.dart:527`.

**Affirmations vérifiées**

- l.1 — lieux : rôle Organisateur ou Administrateur : `backend/src/main/java/fr/pedalons/service/place/PlaceAccessChecker.java:40` ; tags : Administrateur seul : `backend/src/main/java/fr/pedalons/service/tag/TagAccessChecker.java:41` ; pages : Administrateur seul : `backend/src/main/java/fr/pedalons/service/page/TeamPageAccessChecker.java:38`.
- l.3 — site, **Gérer**, icône sur téléphone : `frontend/src/components/team/TeamLayout.tsx:154` ; app, roue dentée « Gérer l'équipe » : `mobile/lib/features/teams/presentation/widgets/team_header.dart:202`.
- l.9 — **Créer un lieu** : `frontend/src/components/team/PlaceList.tsx:109`, `mobile/lib/features/places/presentation/pages/team_places_page.dart:244`.
- l.10-11 — nom 200, adresse et lien de 3 à 200, lien au format d'une adresse web : `backend/src/main/java/fr/pedalons/dto/places/request/PlaceRequest.java` (`@Size`, `@URL`), app `mobile/lib/features/places/domain/place_form.dart:7`.
- l.11 — choisir une adresse place le lieu et remplit l'adresse affichée (une adresse déjà écrite n'est pas remplacée, seulement proposée) : `frontend/src/components/team/PlaceForm.tsx:77`, `mobile/lib/features/places/presentation/widgets/place_form_sheet.dart:168`.
- l.11 — fuseau horaire pris du lieu de départ : `backend/src/main/java/fr/pedalons/service/timezone/EventTimezoneResolver.java:91`.
- l.13 — **Créer** / **Ajouter** : `frontend/src/components/team/PlaceForm.tsx:256`, `mobile/lib/features/places/presentation/widgets/place_form_sheet.dart:280`.
- l.15 — 2 000 caractères : `backend/src/main/java/fr/pedalons/dto/places/request/PlaceRequest.java` (`@Size(max = 2000)`), `frontend/src/components/team/PlaceForm.tsx:228`, `mobile/lib/features/places/domain/place_form.dart:11`. Les notes ne sont que dans `backend/src/main/java/fr/pedalons/dto/places/response/TeamPlaceDto.java:24`, jamais dans le lieu joint à une sortie.
- l.15 — le « i » : sortie `frontend/src/pages/ride/RideDetailPage.tsx:397`, étape `frontend/src/pages/trip/TripDetailPage.tsx:481`, formulaires `frontend/src/components/common/PlaceSelect.tsx:211` ; app `mobile/lib/features/rides/presentation/widgets/ride_departure_block.dart:168`, `mobile/lib/features/trips/presentation/pages/stage_detail_page.dart:714`, `mobile/lib/features/rides/presentation/widgets/editor/place_picker.dart:128`. Il n'apparaît que si des notes existent.
- l.19 — réglage par défaut de l'équipe vidé : `backend/src/main/java/fr/pedalons/service/place/PlaceService.java:94`.
- l.23 — cinq types, selon les sections actives : `frontend/src/pages/team/TeamTagsPage.tsx:50`, `mobile/lib/features/tags/domain/tag_form.dart:26`.
- l.27 — 32 caractères, unique par type sans la casse : `backend/src/main/java/fr/pedalons/domain/tag/Tag.java:31`, `backend/src/main/java/fr/pedalons/repository/tag/TagRepository.java:44`.
- l.32 — 10 tags par contenu, 100 par type : `backend/src/main/java/fr/pedalons/service/tag/TagService.java:68` et `:71` ; tag retiré de tous les contenus : `backend/src/main/java/fr/pedalons/service/tag/TagService.java:150`.
- l.36 — 3 pages : `backend/src/main/java/fr/pedalons/service/page/TeamPageService.java:32` ; onglets du site : `frontend/src/hooks/useNavItems.ts:172` ; « À propos » de l'app : `mobile/lib/features/teams/presentation/pages/team_about_page.dart:93`.
- l.38-41 — libellés : `frontend/src/components/team/TeamPageForm.tsx:126`, `:147`, `:187` ; app `mobile/lib/features/teams/presentation/pages/team_page_editor_page.dart:526`, `:566`, `:631`.
- l.45 — suppression réversible, restauration, effacement : `backend/src/main/java/fr/pedalons/service/page/TeamPageService.java:149`, `:176`, `:163` ; flèches de l'app : `mobile/lib/features/teams/presentation/pages/team_pages_admin_page.dart:515`.
- l.63 — pages supprimées non comptées, **Restaurer** grisé : `backend/src/main/java/fr/pedalons/repository/team/TeamPageRepository.java:37`, `frontend/src/pages/team/TeamPagesAdminPage.tsx:272`, `mobile/lib/features/teams/presentation/pages/team_pages_admin_page.dart:539`.
- l.65 — « Aucune section active » : site `frontend/src/pages/team/TeamTagsPage.tsx:155`, app `mobile/lib/features/tags/presentation/pages/team_tags_admin_page.dart:345`.

**Remarques mineures, non corrigées**

- l.12 — « Cochez **Peut servir de départ**, **Peut servir d'arrivée** » : les deux sont déjà actifs à la création (`frontend/src/components/team/PlaceList.tsx:98`, `mobile/lib/features/places/domain/place_form.dart:86`), et l'app montre des interrupteurs, pas des cases. Dire « Laissez cochés… » ?
- l.36 et l.45 — « faites glisser une page sur le site » : la liste n'écoute que le glisser-déposer HTML5 (`frontend/src/pages/team/TeamPagesAdminPage.tsx:225`), sans code tactile. Sur un téléphone, le geste ne marche sans doute pas (à voir sur un appareil). Préciser « sur ordinateur » ?
- l.40 — « **Public** (tout le monde) » : dans une équipe privée, « Public » veut dire « lisible par lien seulement » (`backend/src/main/java/fr/pedalons/service/common/ContentVisibilityRules.java:24`), et le site remplace alors l'aide du champ (`frontend/src/components/team/TeamPageForm.tsx:174`). Le dire ici ?
- l.57 et l.61 — à la limite, le bouton disparaît (pages) ou se grise (tags) : `frontend/src/pages/team/TeamPagesAdminPage.tsx:202`, `frontend/src/pages/team/TeamTagsPage.tsx:142`, `mobile/lib/features/teams/presentation/pages/team_pages_admin_page.dart:328`, `mobile/lib/features/tags/presentation/pages/team_tags_admin_page.dart:322`. On ne lit donc presque jamais ces messages. Ajouter « **Créer une page** n'apparaît plus » ?
- l.15 — « Seuls les organisateurs et les administrateurs de l'équipe » : l'administration de la plateforme les lit aussi (`backend/src/main/java/fr/pedalons/service/security/SecurityVerifier.java:53`). Hors périmètre du centre d'aide, à confirmer.
- l.19 — oubli : un lieu utilisé ne se supprime sans doute pas. Voir les défauts du rapport.

**Défauts du code ou des libellés**

- Suppression d'un lieu utilisé par une sortie ou une étape : refusée par la base sans message propre (voir « À corriger »).
- `mobile/lib/features/teams/presentation/pages/team_pages_admin_page.dart:405` : le commentaire dit que le serveur ne vérifie pas la limite à la restauration ; il la vérifie (`backend/src/main/java/fr/pedalons/service/page/TeamPageService.java:172`).
- `frontend/src/pages/team/TeamPagesAdminPage.tsx:258` : le crayon reste sur une page supprimée, l'app le retire.

**Écarts de vocabulaire (site | app)**

- Valider un nouveau lieu : site, Créer (`places.form.create`) ; app, Ajouter (`places.form.create`)
- Notes réservées aux : site, « administrateurs » (`places.notes.visibility`) ; app, « admins » (`places.notes.visibility`), forme que le lexique écarte (`docs/BRANDING.md:1143`)

## `handle-report`

**Corrections**

- fr l.1
  - avant : Les signalements sont faits par les membres :
  - après : Les signalements viennent des membres, et de toute personne connectée qui peut lire une sortie, un voyage, une publication ou un parcours de l'équipe :
- fr l.5
  - avant : Quand le contenu signalé appartient à une personne qui a le rôle Organisateur ou Administrateur, seul le rôle Administrateur est prévenu.
  - après : Quand le contenu signalé appartient à une personne qui a le rôle Organisateur ou Administrateur, seul le rôle Administrateur est prévenu dans l'équipe. Chaque signalement est aussi transmis à l'équipe Pédalons.
- fr l.16
  - avant : (rien)
  - après : Personne dans l'équipe ne peut ensuite le restaurer.
- en l.1
  - avant : Reports are filed by members:
  - après : Reports come from members, and from any signed-in person who can read one of the team's rides, trips, posts or routes:
- en l.5
  - avant : When the reported content belongs to someone with the Organizer or Administrator role, only the Administrator role is warned.
  - après : When the reported content belongs to someone with the Organizer or Administrator role, only the Administrator role is warned within the team. Every report also goes to the Pédalons team.
- en l.16
  - avant : (rien)
  - après : Nobody in the team can restore it afterwards.

Preuves :

- l.1 : `backend/src/main/java/fr/pedalons/service/moderation/ReportService.java:163`, l'adhésion n'est exigée que pour une annonce, un commentaire ou un membre.
- l.5 : `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:650`.
- l.16 : `backend/src/main/java/fr/pedalons/service/common/TeamEntityService.java:120`.

**Affirmations vérifiées**

- l.1 — rôle Organisateur ou Administrateur : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:152` ; identité jamais donnée à l'équipe : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:95` (dernier argument `false`).
- l.5 — canaux par défaut, application, push et e-mail, et envoi sans attendre le résumé : `backend/src/main/java/fr/pedalons/enums/NotificationType.java:61`, `backend/src/main/java/fr/pedalons/service/notification/NotificationDispatchService.java:202`.
- l.5 — e-mail éteint par défaut, selon le site : `backend/src/main/resources/application.properties:852`.
- l.5 — ni la personne visée ni celles qui ont signalé : `backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:651` ; texte sans nom : `backend/src/main/resources/notifications/texts_fr.properties:84`.
- l.6 — tuile et **Examiner** : `frontend/src/components/team/dashboard/TodoBand.tsx:158`, `mobile/lib/features/teams/presentation/widgets/dashboard/dashboard_todo.dart:43`. Avec un seul signalement, le libellé est au singulier.
- l.7 — onglet du site `frontend/src/components/team/TeamAdminLayout.tsx:99` ; ligne de l'app `mobile/lib/features/teams/presentation/pages/team_admin_page.dart:155`.
- l.9 — ses propres signalements exclus de la file et de la tuile : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:162`, `backend/src/main/java/fr/pedalons/repository/moderation/ContentReportRepository.java:224`.
- l.13-14 — une carte par contenu, type, nombre, motifs, précisions, extrait, titre qui ouvre : `frontend/src/components/moderation/ModerationQueue.tsx:105`, `mobile/lib/features/moderation/presentation/pages/team_reports_page.dart:484`.
- l.16-17 — suppression confirmée, rejet immédiat qui rend visible : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:185`, `:258` ; `mobile/lib/features/moderation/presentation/pages/team_reports_page.dart:211`.
- l.21 — décision pour tous les signalements du contenu : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:195` ; cent dernières : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:74`.
- l.25 — seuil de trois personnes distinctes : `backend/src/main/java/fr/pedalons/service/moderation/ReportService.java:56`, `backend/src/main/java/fr/pedalons/repository/moderation/ContentReportRepository.java:124`. Qui voit encore : Organisateur et Administrateur, `backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:324` ; commentaires, `backend/src/main/java/fr/pedalons/service/comment/CommentService.java:228`. La personne qui a écrit le contenu ne le voit plus si elle est simple membre. Un membre signalé n'est jamais masqué (`backend/src/main/java/fr/pedalons/service/moderation/ReportService.java:197`).
- l.33 — accès : `frontend/src/pages/team/TeamReportsPage.tsx:35`, `mobile/lib/features/moderation/presentation/pages/team_reports_page.dart:141`.
- l.37 — pas de bouton de suppression pour un membre : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:216`, `frontend/src/components/moderation/ModerationQueue.tsx:218`.
- l.41 — rejeter reste possible quand le contenu a disparu : `backend/src/main/java/fr/pedalons/service/moderation/ModerationService.java:263`.

**Remarques mineures, non corrigées**

- l.5 — « leurs réglages ont alors une colonne **E-mail** » : vrai sur le site (`frontend/src/components/profile/NotificationPreferences.tsx:100`) ; l'app montre une puce par canal, pas une colonne (`mobile/lib/features/notifications/presentation/pages/notification_settings_page.dart:245`).
- l.5 — « Elle ne nomme jamais… » : après la phrase sur la colonne, « Elle » peut se lire « la colonne ». Écrire « La notification » ?
- l.5 — « dans l'application » : la boîte de notifications existe aussi sur le site.
- l.16 — « pour tout le monde » : c'est aussi le texte de la confirmation, mais le rôle Administrateur peut encore ouvrir un contenu supprimé (`backend/src/main/java/fr/pedalons/service/common/IncludeDeletedService.java:20`).
- l.39-41 — le message « Le contenu n'existe plus » dépend du nom du contenu (`frontend/src/components/moderation/ModerationQueue.tsx:146`). Un commentaire supprimé le déclenche. Une sortie ou une publication mise à la corbeille est encore lue (`backend/src/main/java/fr/pedalons/repository/moderation/ContentReportRepository.java:324`) : la carte garde son titre, sans ce message. Préciser « un commentaire » ?
- l.25 — après un rejet, une personne ne peut plus signaler le même contenu (`backend/src/main/java/fr/pedalons/repository/moderation/ContentReportRepository.java:72`) : il faut trois nouvelles personnes pour le masquer encore. À dire ?

**Défauts du code ou des libellés**

- `moderation.queue.description.team` dit « signalés par les membres de l'équipe » (`frontend/src/locales/fr/common.json:1555`), alors que le serveur accepte d'autres personnes connectées.
- `moderation.queue.dismissed` dit « le contenu reste visible » même quand il était masqué ou n'existe plus.

**Écarts de vocabulaire (site | app)**

- Motif HARASSMENT : site, Harcèlement (`moderation.reason.HARASSMENT`) ; app, Harcèlement ou intimidation (même clé)
- Motif VIOLENCE : site, Violence ou menace ; app, Violence ou menaces
- Motif OTHER : site, Autre ; app, Autre raison
- Titre de la bande du tableau de bord (anglais) : site, To do (`teams.dashboard.todo.title`) ; app, To handle (même clé)

## `webhook`

**Corrections**

- fr l.24
  - avant : **Réussi**, **Échec**, **En attente**, **En cours** ou **Ignoré**.
  - après : **Réussi**, **Échec** ou **En attente** (une nouvelle tentative est prévue).
- fr l.32
  - avant : - Le texte part tel quel, même pour une équipe privée, coupé à 1 500 caractères.
  - après : - Le texte part tel quel, même pour une équipe privée, coupé à 1 500 caractères au plus ; au format JSON, il part en entier.
- en l.24
  - avant : **Delivered**, **Failed**, **Pending**, **Sending** or **Skipped**.
  - après : **Delivered**, **Failed** or **Pending** (another attempt is planned).
- en l.28
  - avant : **Webhook URL**, **Language**, **Send comments**, **Save** and **Send a test message**.
  - après : **Webhook URL**, **Language**, **Send comments**, **Save changes** (**Save** in the app) and **Send a test message**.
- en l.32
  - avant : - The text is sent as is, even for a private team, cut at 1,500 characters.
  - après : - The text is sent as is, even for a private team, cut at 1,500 characters at most; in the JSON format, it is sent in full.

Preuves :

- l.24 : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookDeliveryService.java:303`, seuls trois états sont enregistrés.
- l.28 (anglais) : `frontend/src/components/team/TeamWebhookSettings.tsx:329`.
- l.32 : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookMessages.java:262`.

**Affirmations vérifiées**

- l.1 — rôle Administrateur : `backend/src/main/java/fr/pedalons/service/team/TeamAccessChecker.java:43`, appliqué par `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookService.java:50`.
- l.3 — liste complète des annonces, six types : `backend/src/main/java/fr/pedalons/enums/NotificationType.java:105` (sortie, voyage, publication publiés ; sortie et voyage annulés ; sortie modifiée). Pas annoncés : réponse, rappel, groupe retiré, inscription, commentaire, invitation, signalement (l.114), une publication annulée (`backend/src/main/java/fr/pedalons/service/notification/NotificationPublisher.java:165`), une date de voyage changée, l'horaire d'un seul groupe ou l'arrivée d'un parcours (`backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:492`).
- l.7 — site : sections après le formulaire, `frontend/src/pages/team/TeamSettingsPage.tsx:128` ; app : `mobile/lib/features/teams/presentation/pages/team_editor_page.dart:1059`.
- l.9 et l.50 — https, pas d'identifiant, pas d'adresse locale : `backend/src/main/java/fr/pedalons/infrastructure/webhook/WebhookHttpClient.java:121`.
- l.10-12 — libellés et activation par défaut : `frontend/src/components/team/TeamWebhookSettings.tsx:170`, `mobile/lib/features/teams/presentation/widgets/team_webhook_sheet.dart:131`.
- l.16 — format déduit de l'adresse : `backend/src/main/java/fr/pedalons/enums/TeamWebhookKind.java` (méthode `of`), montré à côté de l'adresse `frontend/src/components/team/TeamWebhookSettings.tsx:238`.
- l.20 — test immédiat sur l'adresse enregistrée : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookService.java:147`.
- l.24 — reprises : 5xx, 408, 429, délai, connexion, réseau `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookDeliveryService.java:252` et `:259` ; cinq tentatives `:60` (aucune autre valeur dans `application.properties`).
- l.28 — second webhook, mêmes réglages : `frontend/src/components/team/TeamWebhookSettings.tsx:81`, `mobile/lib/features/teams/presentation/pages/team_editor_page.dart:1071`.
- l.30 — sorties, voyages et étapes, réponses comprises ; ni publications, ni parcours, ni brouillons : `backend/src/main/java/fr/pedalons/service/notification/NotificationDispatchService.java:303`, `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookDeliveryService.java:220`.
- l.31 — sortie ou voyage, date, texte, lien ; pas de nom : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookMessages.java:142` ; titres `backend/src/main/resources/notifications/texts_fr.properties:136`. Pour une étape, la date est celle de l'étape.
- l.33 — 120 secondes : `backend/src/main/resources/application.properties:862` ; supprimé ou masqué avant, il ne part pas : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookDeliveryService.java:209`.
- l.39 — service et quatre derniers caractères : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookService.java:233` ; champ vide = adresse gardée : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookService.java:118`.
- l.43 — **Désactivé** au tableau de bord : `frontend/src/components/team/dashboard/AdminPanel.tsx:279`, `mobile/lib/features/teams/presentation/widgets/dashboard/dashboard_admin.dart:436`.
- l.44 — suppression séparée, adresse à recoller : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookService.java:131` et `:177`.
- l.54 — code HTTP indiqué : `frontend/src/components/team/TeamWebhookSettings.tsx:319`.

**Remarques mineures, non corrigées**

- l.24 — « une erreur réseau est renvoyée » : un nom de domaine introuvable n'est pas réessayé (`backend/src/main/java/fr/pedalons/infrastructure/webhook/WebhookHttpClient.java:154`, puis `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookDeliveryService.java:254`). Trop fin pour l'aide ?
- l.24 et l.20 — un message de test ne change pas la ligne **Dernier envoi** (`backend/src/main/java/fr/pedalons/service/notification/TeamWebhookService.java:168`) : elle n'apparaît qu'après une première vraie annonce. Le dire éviterait une question.
- l.3 — une sortie ou un voyage dont la date est passée n'est pas annoncé, ni son annulation (`backend/src/main/java/fr/pedalons/service/notification/NotificationRecipientResolver.java:687`). Remettre en ligne une sortie déjà annoncée ne l'annonce pas de nouveau (`backend/src/main/java/fr/pedalons/service/notification/event/RidePublished.java:15`). À ajouter ?
- l.3 — un changement de date ou de départ part environ cinq minutes après, les modifications suivantes étant regroupées (`backend/src/main/resources/application.properties:859`). À ajouter ?
- l.48 — le titre reprend l'erreur du site (`frontend/src/locales/fr/common.json:911`). L'app écrit « Cette adresse de webhook n'est pas acceptée : elle doit commencer par https:// et pointer vers un service public. » (`mobile/assets/l10n/fr.json:2722`).

**Défauts du code ou des libellés**

- `mobile/lib/features/teams/presentation/widgets/team_webhook_sheet.dart:211` : le commentaire dit qu'un test change « Dernier envoi » ; le serveur ne l'enregistre pas.
- Les états « En cours » et « Ignoré » ont un libellé dans les deux catalogues mais ne s'affichent jamais sur cette ligne.
- La cause affichée est technique et en anglais (« HTTP 404 », nom d'erreur Java) : `backend/src/main/java/fr/pedalons/service/notification/TeamWebhookDeliveryService.java:260`.
- Le message de test écrit « articles » (`backend/src/main/resources/notifications/texts_fr.properties:118`) ; le lexique impose « publication » (`docs/BRANDING.md:1101`).

**Écarts de vocabulaire (site | app)**

- Adresse refusée : site, L'URL doit être en https… (`errors.api.WEBHOOK_URL_INVALID`) ; app, Cette adresse de webhook n'est pas acceptée… (même clé)
- Les autres sont dans « Vocabulaire ».

## Vocabulaire : libellés, clés et écrans

Catalogues : site `frontend/src/locales/{fr,en}/common.json` (« S »), app `mobile/assets/l10n/{fr,en}.json` (« A »). Le numéro qui suit la lettre et la langue est la ligne : `S fr:2354`. Des faits, sans recommandation.

### 1. Rouvrir une sortie ou un voyage annulé

| | Français | Anglais | Clé | Écran |
|---|---|---|---|---|
| Site, sortie | Restaurer la sortie (S fr:2354) | Restore Ride (S en:2291) | `rides.detail.actions.uncancel` | `frontend/src/components/publication/PublicationHeader.tsx:111` |
| Site, voyage | Restaurer le voyage (S fr:3730) | Restore Trip (S en:3627) | `trips.detail.actions.uncancel` | même menu |
| App, sortie | Rétablir (A fr:1185) | Reinstate (A en:1185) | `rides.manage.reinstate` | `mobile/lib/features/rides/presentation/widgets/ride_manage_menu.dart:88` |
| App, voyage | Rétablir (A fr:1513) | Reinstate (A en:1513) | `trips.manage.reinstate` | `mobile/lib/features/trips/presentation/widgets/trip_manage_menu.dart:89` |

- **Effet différent** : le site remet en **brouillon** après confirmation (`frontend/src/components/publication/usePublicationStatusActions.tsx:210`) ; l'app **publie** aussitôt, sans confirmation (`mobile/lib/features/rides/presentation/widgets/ride_manage_menu.dart:169`, `mobile/lib/features/trips/presentation/widgets/trip_manage_menu.dart:170`).
- Restaurer une **suppression** est un autre geste. Site : « Restaurer » / « Restore », `actions.restore` (S fr:10, S en:10), `frontend/src/components/publication/PublicationHeader.tsx:122`. App : « Restaurer la sortie » / « Restore the ride » (A fr:1187, A en:1187) et « Restaurer le voyage » / « Restore trip » (A fr:1515, A en:1515). Le contenu retrouve le statut qu'il avait, le serveur ne change que la suppression (`backend/src/main/java/fr/pedalons/service/ride/RideService.java:878`).
- « Restaurer la sortie » désigne donc l'annulation sur le site et la suppression dans l'app. Après les deux gestes, le site affiche le même message, « Sortie restaurée avec succès » (S fr:2426 et 2428).
- Lexique : rien dans `docs/BRANDING.md` §8.

### 2. Rouvrir une publication annulée

- Site : Réactiver (S fr:2037) / Reactivate (S en:1989), `posts.detail.actions.uncancel`, `frontend/src/pages/post/PostDetailPage.tsx:234`.
- App : Rétablir (A fr:1252) / Reinstate (A en:1252), `posts.manage.reinstate`, `mobile/lib/features/posts/presentation/widgets/post_manage_menu.dart:104`.
- Effet : **publiée** des deux côtés (`frontend/src/pages/post/PostDetailPage.tsx:137`, `mobile/lib/features/posts/presentation/widgets/post_manage_menu.dart:182`) ; seul le site demande confirmation.
- Suppression : site « Restaurer » (`frontend/src/pages/post/PostDetailPage.tsx:243`) ; app « Restaurer la publication » / « Restore post » (A fr:1254, A en:1254).
- Lexique : rien.

### 3. Valider un nouveau lieu

- Site : Créer (S fr:1826) / Create (S en:1780), `places.form.create`, `frontend/src/components/team/PlaceForm.tsx:256`.
- App : Ajouter (A fr:2818) / Add (A en:2818), `places.form.create`, `mobile/lib/features/places/presentation/widgets/place_form_sheet.dart:280`.
- Lexique : `docs/BRANDING.md:1108` met « Ajouter » parmi les mots à ne pas écrire pour « Create from a list » (créer depuis une liste ; les lieux n'y sont pas nommés) ; `docs/BRANDING.md:1159` cite « Créer un lieu » comme titre.

### 4. Ouvrir le formulaire d'une annonce

- Site : Créer une annonce (S fr:1464) / Create an ad (S en:1424), `list.create.ad`, `frontend/src/pages/ad/AdListPage.tsx:148`.
- App : Publier une annonce (A fr:3199) / Post an ad (A en:3199), `lists.createLabel.ad`, `mobile/lib/features/ads/presentation/pages/ads_page.dart:177` (et nom de l'icône, l.91).
- Titre du formulaire, des deux côtés : Créer une annonce / Create an ad (S fr:289, S en:289 ; A fr:1368, A en:1368).
- Lexique : tranche, `docs/BRANDING.md:1108`, « Créer … une annonce ».

### 5. Valider une nouvelle annonce

- Site : Créer l'annonce (S fr:288) / Create Ad (S en:288), `ads.create.submit`, `frontend/src/pages/ad/CreateAdPage.tsx:95`.
- App : Publier l'annonce (A fr:1370) / Post the ad (A en:1370), `ads.editor.create`, `mobile/lib/features/ads/presentation/pages/ad_editor_page.dart:513`.
- Lexique : ne cite pas ce bouton.

### 6. Webhook en cours d'envoi

- Site : En cours (S fr:3667) / Sending (S en:3567), `teams.settings.webhook.status.SENDING`, `frontend/src/components/team/TeamWebhookSettings.tsx:291`.
- App : Envoi... (A fr:757) / Sending... (A en:757), `teams.dashboard.admin.webhook.status.SENDING`, `mobile/lib/features/teams/presentation/widgets/team_webhook_sheet.dart:495`.
- Effet : jamais affiché, l'état n'est pas enregistré sur le webhook (voir la page webhook).
- Lexique : `docs/BRANDING.md:1148` ne fixe que Actif, Échec, Désactivé et Réussi ; `docs/BRANDING.md:1168` donne la forme des états en cours (« Création... »).

### 7. Tri des parcours par date

- Site : Date de modification (S fr:3108) / Last modified (S en:3034), `routes.list.filters.sort.DATE_TIME`, `frontend/src/components/route/RouteFilterPanel.tsx:92`.
- App : Date (A fr:1639) / Date (A en:1639), `routes.sort.date_time`, `mobile/lib/features/routes/domain/route_filter_labels.dart:39`.
- Lexique : rien.

### 8. Enregistrer (anglais)

- Site : Enregistrer (S fr:11) / Save changes (S en:11), `actions.save`, par exemple `frontend/src/components/team/PlaceForm.tsx:256`.
- App : Enregistrer (A fr:1722) / Save (A en:1722), `routes.editor.save`, par exemple `mobile/lib/features/places/presentation/widgets/place_form_sheet.dart:279`.
- Lexique : « Enregistrer » cité (`docs/BRANDING.md:1165`) ; rien pour l'anglais.

### 9. Dernier envoi du webhook (anglais)

- Site : Dernier envoi : (S fr:3659) / Last delivery: (S en:3559), `teams.settings.webhook.lastAttempt`, `frontend/src/components/team/TeamWebhookSettings.tsx:288`.
- App : Dernier envoi (A fr:376) / Last attempt (A en:376), `teams.editor.webhook.lastAttempt`, `mobile/lib/features/teams/presentation/widgets/team_webhook_sheet.dart:486`.
- Tableau de bord : site « last sent on » (S en:3355), app « Last delivery on {date} » (A en:753).
- Lexique : « dernier envoi » en français (`docs/BRANDING.md:1148`) ; rien pour l'anglais.

### 10. Supprimer le webhook (anglais)

- Site : Supprimer le webhook (S fr:3660) / Remove webhook (S en:3560), `teams.settings.webhook.remove`, `frontend/src/components/team/TeamWebhookSettings.tsx:348`.
- App : Supprimer le webhook (A fr:383) / Delete the webhook (A en:383), `teams.editor.webhook.remove`, `mobile/lib/features/teams/presentation/widgets/team_webhook_sheet.dart:544`.
- Le site écrit « Delete the comments webhook » pour le titre de l'autre webhook (S en:3516), avec le même bouton « Remove webhook ».
- Lexique : rien pour l'anglais.

### 11. Créer un voyage (anglais)

- Valider, site : Créer le voyage (S fr:3700) / Create Trip (S en:3597), `trips.create.button`, `frontend/src/pages/trip/CreateTripPage.tsx:115`.
- Valider, app : Créer le voyage (A fr:1476) / Create trip (A en:1476), `trips.editor.create`, `mobile/lib/features/trips/presentation/pages/trip_editor_page.dart:772`.
- Ouvrir, des deux côtés : Créer un voyage / Create a trip (S fr:1470, S en:1430, `list.create.trip` ; A fr:770, A en:770, `teams.dashboard.createTrip`).
- Lexique : « Créer … un voyage » (`docs/BRANDING.md:1108`) ; rien pour la casse anglaise.

### 12. Répondre à une annonce (anglais)

- Site : Répondre à l'annonce (S fr:262) / Contact the seller (S en:262), `ads.contact.button`, `frontend/src/pages/ad/AdDetailPage.tsx:245`.
- App : Répondre à l'annonce (A fr:1343) / Contact the seller (A en:1343), `ads.contact.cta`, `mobile/lib/features/ads/presentation/pages/ad_detail_page.dart:316`.
- Pas d'écart entre site et app ; l'écart est entre les langues.
- Lexique : `docs/BRANDING.md:1149` impose « Répondre à l'annonce » et écarte « vendeur » ; rien pour « seller ».

### 13. Coût d'une proposition

- Site : « Proposer ou tracer compte 1 des {{limit}} enregistrements du mois. Il en reste {{remaining}}. » (S fr:2586) / « Suggesting or drawing counts as 1 of the month's {{limit}} saves. {{remaining}} left. » (S en:2516), `rides.sheet.panel.cost`, `frontend/src/components/ride/sheet/RouteChoicePanel.tsx:500`. Pas d'équivalent dans les catalogues de l'app.
- Page `plans` : c'est **enregistrer** un parcours tracé, généré ou retouché qui compte (`frontend/src/pages/help/content/plans.fr.md:15`).
- Effet réel : calculer une proposition vérifie qu'il reste de la place (`backend/src/main/java/fr/pedalons/service/route/network/RouteGeneratorService.java:97`) ; le compte n'augmente qu'à l'enregistrement du parcours (`backend/src/main/java/fr/pedalons/service/route/RouteService.java:565`, et `:847` pour un tracé modifié). La page `plans` est exacte, le libellé du site ne dit pas « enregistrer ».
- Lexique : `docs/BRANDING.md:1113` parle d'« enregistrements par mois ».

### 14. Clé `startPlace` du champ date

- Site : `startPlace` vaut « Départ » (S fr:3296) / « Start » (S en:3212). Elle nomme le champ de **date et heure** d'une sortie (`frontend/src/components/ride/form/RideFormFields.tsx:95`) et d'un voyage (`frontend/src/components/trip/TripEditor.tsx:408`), et aussi un **lieu** (`frontend/src/components/publication/PlacesLine.tsx:31`, `frontend/src/components/team/PlaceList.tsx:179`).
- Le champ du lieu a sa propre clé : « Lieu de départ » / « Start Location », `rides.create.form.startPlace.label` (S fr:2341, S en:2278).
- App : sans objet, `rides.editor.startPlace` ne désigne que le lieu (A fr:1085, A en:1085).

### 15. Parcours global / Parcours d'ensemble

- Site : Parcours global (S fr:3705) / Overall Route (S en:3602), `trips.create.form.route.label`, `frontend/src/components/trip/TripEditor.tsx:463`.
- App : Parcours d'ensemble (A fr:1486) / Overall route (A en:1486), `trips.editor.route`, `mobile/lib/features/trips/presentation/pages/trip_editor_page.dart:968`.
- Lexique : rien.

### 16. Ajouter une pièce jointe / Ajouter un fichier

- Site : Ajouter une pièce jointe (S fr:384) / Add attachment (S en:384), `attachments.add`, `frontend/src/components/common/MediaEditor.tsx:319`.
- App : Ajouter un fichier (A fr:1077) / Add a file (A en:1077), `rides.editor.attachmentAdd`, `mobile/lib/features/rides/presentation/widgets/editor/ride_media_section.dart:143`.
- Lexique : rien.

### 17. Quitter le voyage / Se désinscrire

- Site : Quitter le voyage (S fr:3729) / Leave Trip (S en:3626), `trips.detail.actions.leave`, `frontend/src/pages/trip/TripDetailPage.tsx:359`.
- App : Se désinscrire (A fr:1426) / Leave (A en:1426), `trips.leave`, `mobile/lib/features/trips/presentation/pages/trip_detail_page.dart:668`.
- Même effet : l'inscription au voyage est retirée, sans confirmation.
- Lexique : `docs/BRANDING.md:1132` ne tranche que pour une sortie (« Quitter le groupe », et « Se désinscrire » sur « Ma prochaine sortie ») ; rien pour un voyage.
