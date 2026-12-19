# App : choisir une étape sur la page d'un voyage sans changer de page

Plan technique du 2026-12-18, ledger `MOB-261`, sur le modèle de `MOB-244` et `MOB-245`. Règles du site : §4 de
[`2026-12-15-page-voyage-etapes.md`](2026-12-15-page-voyage-etapes.md), `WEB-343`, `WEB-346`. Ni API, ni backend.

**État au 2026-12-19 : exécuté, archivé le 2026-12-19.** Les lots 1 à 7 sont codés (commits du 2026-12-18 au
2026-12-19), tests de widget et Patrol verts sur le Pixel, recette faite sur le Pixel et le simulateur iOS ; `MOB-261`
est clos. Aucun reste dans ce plan. Suite voisine, hors de ce plan : `MOB-273` (la notification d'un commentaire
d'étape ouvre le voyage, pas l'étape).

## 1. Constat

Lire une étape quitte le voyage pour `StageDetailPage` : la carte est refaite, les autres étapes disparaissent. Les deux
pages se partagent les fonctions sans recouvrement (audit de `MOB-261`) et deux sources de géométrie : `tripTracksProvider`
(un lot plafonné à `kTripTrackStageCap`, 12 parcours) pour « Tous », `routeDetailProvider` (un GET) pour l'étape.

## 2. Décisions à appliquer

Arbitrées le 2026-12-18 (`MOB-261`) :

- sur la vue d'une étape, les autres étapes sont masquées et cochables dans la légende ;
- voyage d'une étape : l'adresse nue montre le panneau complet de l'étape, sans barre ; les deux fils sont sur la page,
  celui de l'étape sous son contenu puis celui du voyage, chacun avec son titre ;
- au-delà de 12 étapes : « Tous » garde son plafond, l'étape choisie charge son parcours à la demande ;
- le retour depuis une étape quitte la page, comme pour un groupe ;
- météo sur « Tous » : un tableau, une ligne par étape, et un avis avec « Réessayer » quand elle est indisponible ;
- pastille de la barre : forme courte, numéro et date (« 2 · sam. 14 ») ;
- `PdlStageRail` supprimé, galerie comprise.

De `WEB-346` : « Personnes inscrites » à zéro (déjà vrai) ; un seul « J'y vais », dans l'en-tête et dans toutes les vues,
ni sur les cartes ni dans le panneau d'une étape (sa place dans l'app : §7, point 1) ;
« Parcours à venir », sur la carte d'étape comme dans le panneau ; « Cette étape n'existe plus ».

Du §4, que le ledger reprend : l'adresse nue ouvre toujours « Tous » (pas de `?vue=tous`), celle d'une étape ouvre le
voyage sur elle ; carte d'une étape : son tracé au calque choisi, Pente par défaut ; étape sans parcours : la carte reste,
tout en neutre ; sur « Tous », Pente et Revêtement ouvrent une étape dans ce calque (l'étape du jour pendant le voyage,
sinon la première qui a un parcours), Étapes, Météo et Difficulté restent sur toutes les étapes ; une ligne du tableau
météo ouvre l'étape sur sa météo ; « Tous » porte le fil du voyage, une étape le sien, avec un lien de l'un vers l'autre ;
personnes, Signaler, Modifier, Calendrier dans toutes les vues ; consignes du voyage sur « Tous » seulement ; « GPS » dans
l'en-tête pour un voyage d'une seule route et pour l'étape choisie (toute personne qui lit), plus sur les cartes d'étape.

## 3. Architecture cible

État de la vue. Dans `_TripDetailContentState`, comme `_RideDetailContentState` : `String? _view` (id d'étape, `null`
pour « Tous »), `bool _unknownStage`, `bool _initialClimbOpened`, `_scroll`, les `GlobalKey` `_barKey`,
`_routeSectionKey`, `_mapAnchor`, `_weatherAnchor`, `_tripThreadAnchor`, `_stageThreadAnchor`, le réticule
`RouteCursorController? _cursor` (refait sur `(slug, routeLinesSignature)`, comme la page d'étape) et `int? _checkpoint`.
Vue d'arrivée calculée une fois, d'après l'adresse : étape connue, elle ; inconnue, « Tous » et `_unknownStage` ; aucune,
« Tous ». `selectedStageProvider` suit la vue sans l'être : un lien peut empiler deux pages du même voyage.

La route `stage` (`_tripShellRoute`, `config/router.dart`) garde chemin et `parentNavigatorKey` ; son `pageBuilder:
materialPage(...)`, jamais `builder:`, monte `TripDetailPage(teamSlug, tripSlug, stageSlug, initialClimb)` ; `trip` passe
aussi `initialClimb` ; `_DeepLinkHierarchy` inchangée ; `onBack` reste `context.pop()` dans toutes les vues.

Changer de vue. `_selectView(String? id)` reprend celui de la sortie : rien sur la vue montrée ; sinon
`_initialClimbOpened = true`, `setState` (vue, `_checkpoint = null`, `_unknownStage = false`), `shownTripStagesProvider`
vidé, sélection de point vidée (`tripWaypointSelectionProvider(...).value = null` : la clé d'un point sans id est
`'i$index'`, la même d'une étape à l'autre), `_ensureShownStage()`, puis `scrollToPinnedSliver(always: viaAll)` après
le cadre. `_openLayer` (lot 5) fait de même, sauf le défilement. Deviennent un changement de vue :
`StageCard.onTap`, une ligne de `TripClimbsOverview` (vue puis feuille), une ligne du tableau météo (vue puis météo), un
lien entre fils, un autre tracé touché sur la carte encastrée. `agenda_card.dart` garde `push(Paths.stage)`.

Une seule carte : une `TripRouteSection` sous `_routeSectionKey`, dans `stableSectionSliver(id:
'tripRouteSectionSliver')`, dans les deux vues ; seule la `KeyedSubtree` intérieure change (`keys.trip.routeSection`,
`keys.trip.stageRouteSection`). `TripMap` reste le premier enfant de la colonne, sous la même `KeyedSubtree(mapKey)`.

Ce que `TripMap` apprend, en paramètres optionnels (le harnais de `trip_map_weather_test` compile tel quel) :
`TripStageDto? focusStage`, `ValueChanged<TripStageDto>? onStageTapped`, `void Function(TripStageDto, RouteColorBy)?
onOpenLayer`, `RouteCursorController? cursor`. Avec `focusStage` qui a un parcours : son tracé au mode
`resolveRouteColorBy(tripMapColorModeProvider, tripStageColorModes(...))` via `routeLayerSegmentColors` (Revêtement avec
ses tirets, Météo et Difficulté sur son seul leg) ; les autres étapes absentes, sauf cochées dans la légende
(`shownTripStagesProvider`), alors en `slopeNeutral` ; ses bornes hors Météo et Difficulté, ses points
(`tripWaypointSelectionProvider`), ses montées (`watchRouteClimbOverlay` sur `TripRouteKey`, case de légende,
`openRouteClimbOnMap`), ses pastilles de vent à l'heure de sa zone ; pas de pilule, la barre nomme l'étape ; encastrée,
un `PdlMapController` détenu par la carte écoute `cursor.distance` comme `RouteMap`, réticule partagé avec le profil, les
montées et la frise météo ; sous la carte, `RouteColorModeSwitch` (`keys.trip.stageMapColorBy`) ; plein écran figé au
push, `TripMap(fullscreen: true, focusStage)` : tiroir du profil de l'étape (`DrawerCursor` à une trace), légende du
calque (`traceLegendOf`), autres étapes décochées, case des montées. Une étape sans parcours laisse tout visible en
neutre, sans interrupteur ni profil. Choisir une étape qui a un parcours cadre la carte sur son tracé (son emprise, y
compris au-delà du plafond), revenir à « Tous » ou à une étape sans parcours rend l'emprise du voyage (§7, point 3) ;
le lot 3 le teste dans `trip_map_focus_test.dart`.

Source de géométrie unique. Un troisième `TrackKey`, `TripRouteKey(teamSlug, tripSlug, routeSlug)`, que
`shownRouteProvider` sert depuis `tripRouteGeometryProvider` : `RouteProfile`, `routeGradeBarsProvider`,
`routeSurfaceBarsProvider`, `routeWindBarsProvider` et les montées marchent pour une étape sans un GET. Au-delà du
plafond, `TripTracksController.ensure(slug)` charge le parcours dans `onDemand`, que ni `geometries`, ni `extent`, ni
`requested`, ni `total` ne voient : « Tous » (carte, profil, `TripClimbsOverview`) garde son plafond. Le « GPS » de
l'étape lit la même source (le lot sert un `RouteDetailDto` complet, `gpsSyncStatuses` compris).

Qui appelle `ensure`. `shownRouteProvider` n'écrit rien : c'est la page, par `_ensureShownStage()` (le parcours de la
vue montrée, rien sur « Tous » ni pour une étape sans parcours), à chaque endroit où la vue s'installe — la vue
d'arrivée, après le premier cadre où le voyage est chargé (un lien vers la 13e étape n'a pas d'autre occasion), puis
`_selectView` et `_openLayer` (dont l'étape de `tripLayerStage`). `ensure` est idempotent : sans effet pour un slug du
lot, déjà demandé ou déjà chargé ; un échec se reprend par `retryFailed`.

Vue d'une étape (`_stageSlivers`) : identité avec sa ligne d'inscription, bandeaux, barre, issues du « GPS », nom (`keys.trip.stageTitle`), bloc de
départ de l'étape (lieux de départ et d'arrivée avec leurs notes, arrivée estimée, sans inscription), tuiles, « Parcours »
(`TripRouteSection` avec `focusStage` : profil, revêtement, « Détails », points et montées repliés), « Parcours à venir »,
sa description, « Personnes inscrites » du voyage, sa Météo complète, son fil titré et un lien vers celui du voyage.

Ligne d'inscription (§7, point 1) : sur la vue d'une étape et sur le voyage d'une étape, le contrôle de
`_registrationControl` — badge `keys.trip.goingBadge` ou bouton `keys.trip.joinButton`, mêmes règles — passe dans le
bloc d'identité, sous les badges, avec le bandeau d'échec d'inscription au-dessus ; sur « Tous », il reste dans le bloc
de départ du voyage. Une seule de ces places par vue : les clés restent uniques.

Voyage d'une étape, sans barre, à l'adresse nue comme à celle de l'étape : identité avec sa ligne d'inscription,
bandeaux, panneau de l'étape,
consignes du voyage, personnes, météo et fil de l'étape, fil du voyage ; « GPS » sur l'étape ; `?montee=N` vaut. Voyage
sans étape sur sa route propre : inchangé (`RouteSection`, `routeDetailProvider`).

Météo de « Tous » : `TripStagesWeather`, une ligne par étape qui a un leg (« 2 · sam. 14 · 09:00 », température, vent,
pluie, fuseau de l'étape) ; la toucher ouvre l'étape sur sa météo. `UNAVAILABLE` ou lecture en échec : un bloc « Météo des
étapes » avec `WeatherUnavailableState` et « Réessayer ». Rien en chargement, terminé, annulé ou `OUT_OF_RANGE` : le
widget passe par la garde de `watchTripMapWeather` et de `_stageSummaries` (`isPast` ou `isCancelled` : aucune lecture
de `tripWeatherProvider`, donc aucun appel). Les cartes gardent leur résumé.

Barre : `TripStageBar`, l'ossature de `RideGroupBar` (`PdlPinnedToolbar`, `PdlChipRow`, `RevealWhenSelected`), « Tous »
puis les étapes dans l'ordre, pastille « 2 · sam. 14 » (`AppFormatters.formatStageDay`, fuseau de l'étape) avec
l'échantillon de `stagePaletteIndexes` (aucun sans parcours), nom complet en sémantique. Étape inconnue : « Tous » sous un
`PdlBanner` warn (`keys.trip.stageNotFound`) au-dessus de la barre, retiré au premier choix.

## 4. Extrait de `ride_detail_page.dart` et de ses voisins (lot 2), la sortie appelant les mêmes corps

- `core/utils/scroll_reveal.dart` : `Future<void> revealFarInScroll(BuildContext context, ScrollController scroll,
  GlobalKey anchor)` (corps de `_revealFar`) et `void scrollToPinnedSliver(BuildContext context, ScrollController scroll,
  GlobalKey sliverKey, {required bool always})` (corps de `_scrollToBar`) ; les méthodes de la page délèguent.
- `core/widgets/reveal_when_selected.dart` : `RevealWhenSelected({super.key, required bool selected, required Widget
  child})`, déplacé de `ride_group_bar.dart`.
- `core/widgets/stable_section_sliver.dart` : `Widget stableSectionSliver({required String id, required Key key,
  required Widget section})` ; la sortie passe `'rideRouteSectionSliver'`.
- `rides/presentation/widgets/weather_map_layer.dart` : `List<Color> routeLayerSegmentColors(RouteDetailDto route,
  RouteColorBy colorBy, {WeatherLegDto? windLeg, required MapPalette palette})`, corps de `RideGroupsMap._segmentColors`.
- `routes/presentation/widgets/route_profile_block.dart` : `RouteProfileBlock({super.key, required TrackKey trackKey,
  required ShownRoute route, required RouteColorBy colorBy, required RouteCursorController cursor,
  WaypointSelectionController? selection, WeatherLegDto? windLeg})`, le `_profileBlock` de `RouteSection`, mêmes clés.
- `CommentThread` gagne `String? title` (défaut `rides.comments`) ; `PdlChip` gagne `String? semanticLabel`.

## 5. Lots

Chaque lot finit sur `flutter analyze` propre (`lib/`, `test/`, `patrol_test/`, `help_captures/`) et `bash tool/test.sh`.

Lot 1, source unique. Modifiés : `routes/domain/track_key.dart` (`final class TripRouteKey extends TrackKey`),
`routes/providers/route_elevation_provider.dart` (les deux `switch`), `trips/providers/trip_tracks_provider.dart`
(`TripTracksState.onDemand`, `onDemandFailed`, `RouteDetailDto? geometryOf(String slug)` ; `void ensure(String
routeSlug)`, sans effet pour un slug du lot, déjà demandé ou déjà chargé ; `reload` et `retryFailed` couvrent `onDemand`). Créé :
`trips/providers/trip_route_geometry_provider.dart` (`tripRouteGeometryProvider =
Provider.autoDispose.family<AsyncValue<RouteDetailDto>, TripRouteKey>`). Aucun consommateur ne change. Tests : créer
`test/features/trips/trip_route_geometry_test.dart` (slug du lot sans appel ; 13e étape en un appel d'un slug ;
`requested`, `total`, `extent`, `truncated`, `isLoading`, `tripElevationProvider`, `tripClimbSummary` inchangés ; relu par
`routeRevisionProvider` ; échec puis « Réessayer » ; `shownRouteProvider(TripRouteKey)` sans `getRouteDetail`) ;
`trip_tracks_provider_test.dart` vert sans retouche. Fin : la géométrie d'une étape se lit par `TripRouteKey`.

Lot 2, pièces communes (le §4). Tests de la sortie, de `RouteSection` et de `CommentThread` verts sans retouche ; un cas
`title` de `CommentThread` et un cas `semanticLabel` de `PdlChip` ajoutés. Fin : rien de visible.

Lot 3, `TripMap` et l'étape choisie. Modifiés : `trip_map.dart` (§3), `trip_stage_selection_provider.dart`
(`shownTripStagesProvider = StateProvider.autoDispose.family<Set<String>, TripKey>`, `tripWaypointSelectionProvider =
Provider.autoDispose.family<WaypointSelectionController, TripKey>`, sur le précédent de `rideWaypointSelectionProvider`
— la carte, son plein écran et le profil la partagent sans paramètre ; la page la vide à chaque changement de vue), `trips/domain/trip_weather_map.dart`
(`List<RouteColorBy> tripStageColorModes(TripStageDto stage, RouteDetailDto? route, Map<String, WeatherLegDto> legs)`),
`trip_detail_page.dart` (« Tous » passe par la section). Créé : `trips/presentation/widgets/trip_route_section.dart`,
`TripRouteSection({super.key, required TripKey tripKey, required TripDto trip, TripStageDto? focusStage, required String?
selectedStageId, required ValueChanged<String> onSelect, ValueChanged<TripStageDto>? onStageTapped, void
Function(TripStageDto, RouteColorBy)? onOpenLayer, RouteCursorController? cursor, ValueChanged<int>? onOpenClimb,
ValueChanged<String>? onFocusWaypoint, Key? mapKey})`. Tests : créer `test/features/trips/trip_map_focus_test.dart`
(`debugSkipNativeMap`, `TripMapProbe`) : Pente par défaut, Revêtement et tirets, Météo et Difficulté sur le seul leg,
autres étapes absentes puis neutres une fois cochées, bornes et points, montées, réticule, étape sans parcours, 13e étape
par `onDemand`, plein écran (cases, tiroir). `trip_map_weather_test`, `trip_map_locale_test`, `trip_screens_test` verts
sans retouche. Fin : `TripMap` sait montrer une étape ; la page ne s'en sert pas encore.

Lot 4, la barre et la vue. Modifiés : `config/router.dart` (§3) ; `trip_detail_page.dart` (`TripDetailPage({super.key,
required String teamSlug, required String tripSlug, String? stageSlug, int? initialClimb, DateTime? now})`, l'état du §3,
`_selectView`, `_ensureShownStage` (vue d'arrivée et `_selectView`), `_openClimbOfStage(TripStageDto stage, int n)`,
`_maybeOpenInitialClimb`, `_allSlivers`, `_stageSlivers`, la ligne d'inscription du bloc d'identité sur la vue d'une
étape (§7, point 1), « GPS » et partage selon la vue, `stillShows` de `listenTripMapWindMode`
selon la vue) ; `trip_climbs_overview.dart`
(`required void Function(TripStageDto stage, int number) onOpen`) ; `core/utils/formatters.dart` (`static String
formatStageDay(DateTime instant, String? zone)`) ; `trips/keys.dart` ; `stage_detail_page.dart` (réexporte ce qui a
déménagé). Créés : `trip_stage_bar.dart` (`TripStageBar({super.key, required TripDto trip, required String?
selectedStageId, required ValueChanged<String?> onSelected})`, `static String chipLabel(TripStageDto stage)`) ;
`stage_panel.dart` (`stageStatTiles`, `stageArrivalLine` déménagés, `StageDepartureBlock({super.key, required TripDto
trip, required TripStageDto stage, DateTime? now})`, `TripStageWeatherSection({super.key, required TripKey tripKey,
required TripDto trip, required TripStageDto stage, required bool cursorEnabled, int? selectedCheckpoint,
ValueChanged<WeatherCheckpointDto>? onCheckpointTap})`) ; `trips/domain/trip_stage_route.dart` (`bool
stageRoutePending(TripDto trip, TripStageDto stage, {DateTime? now})`, la règle de `stageRouteToCome`). Clés : `stageBar`,
`allChip`, `stageChip(slug)`, `stageChipSwatch(slug)`, `stageNotFound`, `stageRoutePending`. Textes : `trips.stageBar.label`
(« Étapes du voyage » / « Trip stages »), `trips.stageBar.chipSemantics` (« Étape {index}, {name}, {date} » / « Stage
{index}, {name}, {date} »), `trips.comments.stageTitle` (« Commentaires de l'étape » / « Stage comments ») ;
`trips.stage.notFound` et `notFoundMessage` réécrits (« Cette étape n'existe plus », « Elle a peut-être été retirée du
voyage. » / « This stage no longer exists », « It may have been removed from the trip. ») ; `rides.routeUpcoming` repris.
Tests : créer `test/features/trips/trip_detail_stage_view_test.dart` sur le modèle de `ride_detail_group_view_test` :
arrivée (adresse nue, inscrite ou non ; lien d'étape ; lien vers la 13e étape d'un voyage de quatorze, qui charge son
parcours en un appel et montre tracé, profil, montées et « GPS » ; étape inconnue et son bandeau), barre (ordre, libellé,
échantillon, pastille cochée), changement sans navigation (13e étape choisie par la barre : un `ensure`), même élément
`TripMap` de « Tous » à une étape, à une autre, à « Tous », défilement (les trois règles), retour = `pop`, carte
d'étape et ligne de montées, `?montee=N` (lien d'étape ; ignoré sur l'adresse nue d'un voyage à plusieurs étapes),
ordre des blocs, frise météo vers le réticule, « GPS » d'une étape sans inscription, inscription sur la vue d'une étape
(« Rejoindre » puis « J'y vais » dans l'identité, une seule fois sur la page, aucun dans le bloc de départ de l'étape ;
non-membre ou voyage terminé : rien), point choisi sur une étape puis autre étape (sélection vide, rien de surligné),
par le routeur (`GoRouter`, `trip` et sa fille `stage`). Réécrire dans `trip_screens_test.dart`
« toucher une montée pousse l'étape » (la vue s'ouvre sur place) et « voyage-etapes-mobile-cible » (la barre).
`StageDetailPage` n'est plus routée, ses tests restent verts. Fin : une étape se lit sur la page du voyage.

Lot 5, voyage d'une étape, météo de « Tous », calques, fils. Modifiés : `trip_detail_page.dart` (`_singleSlivers`, avec
la ligne d'inscription du bloc d'identité ; `_openLayer(TripStageDto stage)` qui vide la sélection de point, appelle
`_ensureShownStage` et révèle la carte, pas la barre ; `routePending: stageRoutePending(trip, stage, now: now)` passé à
chaque `StageCard`) ; `trip_map.dart` et `trip_weather_map.dart`
(`TripMapColorBy` gagne `grade` et `surface` : « Étapes | Pente | Revêtement | Météo | Difficulté », chaque segment s'il a
un sens, Revêtement si l'étape du calque, chargée par `ensure`, a un revêtement connu) ; `stage_card.dart` (ni
`exportable`, ni « GPS », ni `stageExportable` ; gagne `bool routePending = false`, qui dit `rides.routeUpcoming` sous
le nom, clé `keys.trip.stageRoutePendingOnCard(slug)`, comme `RideGroupCard.routePending` ; la sémantique de la
pastille garde `trips.stage.numberOf`) ; `lib/dev/card_gallery/gallery_sections.dart` (`_stage` perd `exportable`,
gagne `routePending` ; le cas `etape-inscrite` devient `etape-parcours-a-venir`) ; `help_captures/join_trip.dart`
(surligne la barre, plus `keys.trip.stageGps`). Créés : `trips/domain/trip_layer_stage.dart` (`TripStageDto? tripLayerStage(TripDto trip,
{DateTime? now})`), `trip_stages_weather.dart` (`TripStagesWeather({super.key, required TripKey tripKey, required TripDto
trip, required ValueChanged<TripStageDto> onOpen})`), `trip_thread_links.dart` (`TripThreadLinks({super.key, required
TripDto trip, required TripStageDto? stage, required ValueChanged<String?> onOpen})`). Supprimé :
`test/features/trips/stage_export_test.dart`. Clés : `stagesWeather`, `stagesWeatherUnavailable`,
`stagesWeatherRow(slug)`, `stageThreadLink(slug)`, `tripThreadLink`, `stageRoutePendingOnCard(slug)`. Textes : `trips.weather.stagesTitle` (« Météo des
étapes » / « Stage weather »), `trips.weather.stagesCaption` (« Météo de chaque étape, de son départ à son arrivée » /
« Each stage's weather, from its start to its finish »), `trips.comments.tripTitle` (« Commentaires du voyage » / « Trip
comments »), `trips.comments.stageThreads` (« Chaque étape a aussi son fil : » / « Each stage has its own thread
too: »), `trips.comments.stageThreadLink` (« {index} · {name} ({count}) »), `trips.comments.stageThread` (« Ce fil est
celui de l'étape. » / « This thread is the stage's. »). Tests : `trip_detail_stage_view_test` gagne « voyage d'une
étape » (sans barre, ordre, « GPS », « Rejoindre » puis « J'y vais » dans l'identité, deux fils titrés, `?montee=N`),
« météo de Tous » (lignes, toucher, `UNAVAILABLE` et échec avec « Réessayer », rien en chargement, annulé,
`OUT_OF_RANGE` ; voyage terminé : rien, et `getTripWeather` jamais appelé), « calques de Tous » (Pente ouvre l'étape du
calque, carte révélée ; Revêtement ; étape du jour ; étape du calque au-delà du plafond : un `ensure`) et « liens entre
fils ». Réécrire : `trip_screens_test` « voyage-une-etape-mobile-cible », `trip_map_weather_test` (interrupteur, voyage
sans prévision), `departure_cards_test` (plus de « GPS » de carte ; « Parcours à venir » sur une étape à venir sans
parcours, rien sur une étape passée ou qui a un parcours) et le test R7 de `test/dev/card_gallery_defects_test.dart`
(aucun `keys.trip.stageGps` dans la section `etapes` ; « Parcours à venir » dans `etape-parcours-a-venir`). Fin : le §2
est tenu.

Lot 6, la page d'étape supprimée. Supprimés : `stage_detail_page.dart`, `core/pdl/pdl_stage_rail.dart`, son export de
`pdl.dart`, sa ligne C9 de `core/pdl/README.md`, le bloc C9 et l'état `_stage` de `dev/pdl_gallery_page.dart`, le groupe
`PdlStageRail.truncate` de `test/core/pdl/wave_c_test.dart` ; `PdlMetrics.stageRail` reste (`pdl_prev_next_nav.dart`).
Modifié : le commentaire de `gpx_preview_map_layer.dart`. Textes retirés : `trips.stage.overview`, `backToTrip`, et
`noRouteTitle`, `noRouteMessage` (§7, point 4) ; `trips.stage.numberOf` reste (sémantique de la pastille de
`StageCard`), et chaque clé retirée est d'abord cherchée par `grep -rn` dans `lib/` (`check_l10n_keys.py` ne compare que
`fr.json` et `en.json` entre eux). Tests portés sur `TripDetailPage(stageSlug: …)` :
`stage_map_weather_test.dart` devient `trip_stage_view_map_test.dart` (mêmes cas) ; `trip_weather_test`, groupe
« écran 25 » ; `trip_screens_test`, groupes « écran 25 », « écran de l'étape » (maquette cible), notes de lieu de
l'étape, « cols et montées » de l'étape, aide `openStage` retirée. Fin : `grep -rn 'StageDetailPage\|PdlStageRail' lib
test` vide.

Lot 7, Patrol, captures, aide, documentation, ledger. `patrol_test/modules/trip.dart` : `openStage` touche la carte
d'étape et attend `keys.trip.stageTitle` ; `selectStage(String stageSlug)` et `showAll()` par la barre, avec le glissé de
`_tapBarChip` de `modules/ride.dart`, mis en commun ; `tapRail` et `stagePositionIs` retirés. Tests repris :
`trip_join_leave_test`, `stage_comments_test`, `user_timezone_test`, `ride_climbs_test` (`?montee=2`, ligne de « Tous »
qui reste sur la page). Clés retirées : `stageRail`, `stagePosition`, `stageGps`. `help_captures/join_trip.dart` : une
capture de la vue d'une étape ; aide `join-trip` (fr, en) : barre de l'app, « GPS », montées, inscription dans
l'identité ; `node scripts/help-captures.mjs check`. `mobile/CLAUDE.md` l. 227 et 252 (avec `MOB-276`). Ledger : `MOB-261`
« Livré », et tant que Patrol n'a pas tourné `kind: tests`, `e2e: mobile:written`, `recette: android:todo ios:todo` ;
`node scripts/ledger.mjs index`, puis `check`.

## 6. À ne pas défaire

- `MOB-244` : la vue est un état de la page, pas une route, et le retour quitte la page ; une seule section sous une
  `GlobalKey` dans un sliver de clé stable ; l'inscription reste dans le bloc de départ de « Tous », rien de collé en bas ;
  la vue d'arrivée est calculée une fois.
- `MOB-245` : Météo et Difficulté de « Tous » colorent sans quitter « Tous » ; le plein écran est figé au push, le tiroir de
  « Tous » reste le profil du voyage ; aucun segment sous `PdlMetrics.tapTarget`.
- `MOB-266` : une étape dont la géométrie n'est pas dans le lot n'a pas de colonne, jamais « Aucune montée », même chargée à
  la demande ; un liseré touché sur la vignette ouvre le plein écran sans rien sélectionner ; pas de `revealTappedMarker`
  sur la pastille de montée.
- `MOB-267` : la couleur d'une étape est `stagePaletteIndexes`, comptée sur le voyage entier ; ni trait, ni pastille, ni
  échantillon pour une étape sans parcours ; `StageCard.paletteIndex` obligatoire. `MOB-275` : `tracedStageCount`.
- `mobile/CLAUDE.md` : un seul « GPS », dans la barre ; les heures d'une étape dans son fuseau.

Risques : un enveloppant conditionnel autour de `TripMap` recrée la vue native (le test `same(map)` le garde) ; une pièce
de « Tous » qui lirait `onDemand` casserait le plafond (tests du lot 1) ; `shownRouteProvider` n'écrit rien, `ensure`
part de la page, et un chemin d'entrée dans une vue qui l'oublierait laisserait l'étape au-delà du plafond vide (le
test du lien vers la 13e étape le garde) ; `revealInScroll` sous une barre épinglée (la page d'étape passe un `topInset`, la sortie non).

## 7. Questions tranchées le 2026-12-19

1. « Rejoindre » et « J'y vais » : dans le bloc d'identité, sous les badges, sur la vue d'une étape et sur le voyage
   d'une étape seulement (le §3, « Ligne d'inscription ») ; sur « Tous », l'inscription reste dans le bloc de départ du
   voyage. Écarté : l'identité dans toutes les vues, et le bloc de départ de l'étape (`WEB-346`).
2. La météo de « Tous » : une ligne par étape sur deux niveaux, sans défilement horizontal. Écartés : le tableau à six
   colonnes à faire glisser, et les cartes d'étape seules.
3. Le cadrage : choisir une étape cadre la carte sur son tracé ; revenir à « Tous » rend l'emprise du voyage. Écarté :
   garder l'emprise du voyage, comme la sortie le fait pour ses groupes.
4. L'étape sans parcours : la carte reste, toutes les étapes en neutre, sans interrupteur ni profil, et « Parcours à
   venir » quand la règle vaut. Pas d'état vide : `trips.stage.noRouteTitle` et `noRouteMessage` sont retirés au lot 6.

## 8. Recette

Pixel et simulateur iOS, clair et sombre : trois étapes dont une sans parcours, une étape, aucune étape sur une route
propre, quatorze étapes (la 13e à la demande) ; inscrite, membre sans inscription, lien d'une équipe privée ; sans
prévision, terminé, annulé. La carte ne clignote pas d'une vue à l'autre, vu image par image, comme `MOB-244`.
