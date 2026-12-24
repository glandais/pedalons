import 'package:flutter/widgets.dart';

import '../../api/generated/export.dart' show SurfaceType;

class _RoutesKey extends ValueKey<String> {
  const _RoutesKey(String value) : super('routes_$value');
}

/// La parcothèque : l'onglet Explorer et la section Parcours d'une équipe.
class RoutesKeys {
  /// La carte (ou la ligne compacte) d'un parcours de la liste.
  ValueKey<String> card(String routeSlug) => _RoutesKey('card_$routeSlug');

  /// Les tags d'une carte (ou d'une ligne compacte) de la liste.
  ValueKey<String> cardTags(String routeSlug) =>
      _RoutesKey('cardTags_$routeSlug');

  /// Le badge de visibilité d'une carte de parcours — posé seulement quand
  /// elle diffère de celle de l'équipe (règle R1).
  ValueKey<String> cardVisibility(String routeSlug) =>
      _RoutesKey('cardVisibility_$routeSlug');

  /// L'extrait d'une carte de parcours en densité « vignettes » (règle R12).
  ValueKey<String> cardExcerpt(String routeSlug) =>
      _RoutesKey('cardExcerpt_$routeSlug');

  /// L'état vide filtré, « cul-de-sac ».
  final emptyState = const _RoutesKey('emptyState');

  /// L'état vide sans filtre : « Aucun parcours ».
  final noneState = const _RoutesKey('noneState');

  /// Le compteur sous la barre (« 47 parcours », règle RL8).
  final resultCount = const _RoutesKey('resultCount');

  /// « Créer un parcours » de cet état vide, pour qui gère les parcours.
  final emptyAddButton = const _RoutesKey('emptyAddButton');

  final filterApplyButton = const _RoutesKey('filterApplyButton');
  final filterButton = const _RoutesKey('filterButton');

  /// « Effacer les filtres » dans la feuille de filtres (règle RL4).
  final filterClearButton = const _RoutesKey('filterClearButton');

  /// Une valeur d'un choix de la feuille de filtres (revêtement, relief…).
  ValueKey<String> filterChoice(Object value) =>
      _RoutesKey('filterChoice_$value');

  /// Les trois segments du contrôle de vue (règle RL9) : « Vignettes »,
  /// « Lignes », « Carte ».
  final listViewSegment = const _RoutesKey('listViewSegment');
  final rowsViewSegment = const _RoutesKey('rowsViewSegment');
  final mapViewSegment = const _RoutesKey('mapViewSegment');
  final mapView = const _RoutesKey('mapView');

  /// La bascule « Tracés / Chaleur » de la carte d'une équipe, et sa légende
  /// (docs/LEDGER_*.md API-216).
  final mapModeTracesSegment = const _RoutesKey('mapModeTracesSegment');
  final mapModeHeatSegment = const _RoutesKey('mapModeHeatSegment');
  final heatLegend = const _RoutesKey('heatLegend');
  final searchField = const _RoutesKey('searchField');

  /// La puce « Portée » d'Explorer (règle RL2).
  final scopeChip = const _RoutesKey('scopeChip');

  /// La puce de tri, en tête des critères.
  final sortChip = const _RoutesKey('sortChip');

  /// « Créer » : créer un parcours, à droite de la recherche de l'équipe
  /// (ledger `MOB-79`, règle RL13).
  final createButton = const _RoutesKey('createButton');

  /// Le chevron à côté de « Créer » : la feuille des créations de parcours.
  final createMenuButton = const _RoutesKey('createMenuButton');

  /// Les lignes de cette feuille.
  final drawRow = const _RoutesKey('drawRow');
  final importGpxRow = const _RoutesKey('importGpxRow');
  final generateRow = const _RoutesKey('generateRow');
}

class _RouteDetailKey extends ValueKey<String> {
  const _RouteDetailKey(String value) : super('routeDetail_$value');
}

class RouteDetailKeys {
  /// « Profil d'altitude provisoire » au-dessus du profil (ledger `MOB-76`).
  final elevationRefining = const _RouteDetailKey('elevationRefining');

  /// Le profil altimétrique, tiré du tracé.
  final elevationProfile = const _RouteDetailKey('elevationProfile');

  /// Le `⋯` de la barre du haut : le menu d'organisateur, ou signaler le
  /// parcours.
  final moreButton = const _RouteDetailKey('moreButton');

  /// Le partage de la barre du haut.
  final shareButton = const _RouteDetailKey('shareButton');

  /// Le titre du parcours, dans l'identité en tête de la fiche.
  final title = const _RouteDetailKey('title');

  // Les sections de la fiche, dans l'ordre de la maquette
  // `parcours-mobile-cible` (ledger `MOB-134`, lot 10).
  final statTiles = const _RouteDetailKey('statTiles');

  /// La section « Parcours » (`RouteSection`) : carte, interrupteur, profil,
  /// revêtement, « GPS ».
  final routeSection = const _RouteDetailKey('routeSection');
  final descriptionSection = const _RouteDetailKey('descriptionSection');
  final waypointsSection = const _RouteDetailKey('waypointsSection');
  final climbsSection = const _RouteDetailKey('climbsSection');
  final usagesSection = const _RouteDetailKey('usagesSection');
  final informationSection = const _RouteDetailKey('informationSection');
  final commentsSection = const _RouteDetailKey('commentsSection');

  /// La carte de `RouteSection`.
  final map = const _RouteDetailKey('map');

  /// Le bouton ⓘ de « Profil » et sa feuille (la source des altitudes).
  final profileSource = const _RouteDetailKey('profileSource');
  final profileSourceSheet = const _RouteDetailKey('profileSourceSheet');

  /// Le bouton ⓘ de la légende du revêtement (OpenStreetMap).
  final surfaceSource = const _RouteDetailKey('surfaceSource');

  /// « Détails » de `RouteSection`, qui pousse la fiche du parcours (une
  /// étape, lot 11).
  final details = const _RouteDetailKey('details');

  /// Le revêtement le long du parcours (ledger `MOB-81`) : la section, la
  /// bascule Pente / Revêtement de la fiche, la ligne « en cours », la barre de répartition
  /// et l'attribution OpenStreetMap.
  final surfaceSection = const _RouteDetailKey('surfaceSection');
  final surfaceColorBy = const _RouteDetailKey('surfaceColorBy');

  /// Un segment de l'interrupteur Pente | Revêtement | Météo d'une carte de
  /// parcours (ledger `MOB-105`), par le nom du mode : `grade`, `surface`,
  /// `wind`.
  ValueKey<String> colorByMode(String mode) => _RouteDetailKey('colorBy_$mode');

  /// Le même interrupteur, posé sur la carte d'un groupe, d'une sortie solo
  /// ou d'une étape **en plein écran** (ledger `MOB-105`) : il partage l'état
  /// de celui de la carte encastrée.
  final fullscreenColorBy = const _RouteDetailKey('fullscreenColorBy');

  /// La légende d'un tracé (ledger `MOB-223`) : le contenu du panneau, ses
  /// crédits, l'échelle au-dessus du profil, le tiroir « Profil » du plein
  /// écran et sa poignée.
  final traceLegend = const _RouteDetailKey('traceLegend');

  /// Les tracés à cocher du panneau de la légende, et la ligne de l'un d'eux.
  final traceList = const _RouteDetailKey('traceList');
  ValueKey<String> traceListItem(String id) => _RouteDetailKey('trace_$id');

  /// La case « Cols et montées » du panneau de la légende (MOB-264), la feuille
  /// du détail d'une montée, son « ← Montées », son profil et la ligne de la
  /// montée n°[n] de la liste.
  final climbLayerToggle = const _RouteDetailKey('climbLayerToggle');
  final climbDetailSheet = const _RouteDetailKey('climbDetailSheet');
  final climbDetailBack = const _RouteDetailKey('climbDetailBack');
  final climbProfile = const _RouteDetailKey('climbProfile');
  ValueKey<String> climbRow(int n) => _RouteDetailKey('climbRow_$n');

  final legendSurfaceCredit = const _RouteDetailKey('legendSurfaceCredit');
  final legendWeatherCredit = const _RouteDetailKey('legendWeatherCredit');
  final traceScale = const _RouteDetailKey('traceScale');
  final profileDrawer = const _RouteDetailKey('profileDrawer');
  final profileDrawerHandle = const _RouteDetailKey('profileDrawerHandle');
  final drawerProfile = const _RouteDetailKey('drawerProfile');
  final surfacePending = const _RouteDetailKey('surfacePending');
  final surfaceBar = const _RouteDetailKey('surfaceBar');
  final trafficHint = const _RouteDetailKey('trafficHint');
  final surfaceAttribution = const _RouteDetailKey('surfaceAttribution');

  /// Le bouton « GPS » de `RouteSection` (et de la feuille de parcours d'une
  /// étape).
  final gps = const _RouteDetailKey('gps');

  /// Une carte de « Utilisé dans », par le slug de la sortie ou du voyage.
  ValueKey<String> usage(String slug) => _RouteDetailKey('usage_$slug');
}

class _RouteEditorKey extends ValueKey<String> {
  const _RouteEditorKey(String value) : super('routeEditor_$value');
}

/// L'éditeur de parcours, création et modification (ledger `MOB-79`). Les
/// boutons de médias (logo, images, pièces jointes) gardent les clés de
/// `keys.rideEditor` : c'est le même widget.
class RouteEditorKeys {
  final forbidden = const _RouteEditorKey('forbidden');
  final loadError = const _RouteEditorKey('loadError');

  /// L'étape 1 de la création : la zone « Importer un fichier GPX ».
  final pickStep = const _RouteEditorKey('pickStep');
  final pickButton = const _RouteEditorKey('pickButton');

  /// Le bandeau « Fichier refusé », à l'étape 1 comme dans la section Tracé.
  final refusedBanner = const _RouteEditorKey('refusedBanner');
  final pickAnotherButton = const _RouteEditorKey('pickAnotherButton');

  final trackSection = const _RouteEditorKey('trackSection');
  final trackChangeButton = const _RouteEditorKey('trackChangeButton');
  final trackReplaceButton = const _RouteEditorKey('trackReplaceButton');
  final trackReplaceCancel = const _RouteEditorKey('trackReplaceCancel');
  final trackWarning = const _RouteEditorKey('trackWarning');

  final nameField = const _RouteEditorKey('nameField');

  /// L'aide « Repris du fichier GPX » sous le nom.
  final nameFromGpxHint = const _RouteEditorKey('nameFromGpxHint');
  final slugRow = const _RouteEditorKey('slugRow');
  final slugField = const _RouteEditorKey('slugField');
  final slugSave = const _RouteEditorKey('slugSave');
  final markdownField = const _RouteEditorKey('markdownField');
  final surface = const _RouteEditorKey('surface');

  /// Un segment du choix de surface.
  ValueKey<String> surfaceOption(SurfaceType surface) =>
      _RouteEditorKey('surface_${surface.json}');
  final visibility = const _RouteEditorKey('visibility');
  final tagsRow = const _RouteEditorKey('tagsRow');
  final saveButton = const _RouteEditorKey('saveButton');
  final errorBanner = const _RouteEditorKey('errorBanner');
  final staleBanner = const _RouteEditorKey('staleBanner');

  // Le planificateur embarqué (ledger `MOB-170`).

  /// « Tracer sur la carte », à l'étape 1 de la création.
  final drawButton = const _RouteEditorKey('drawButton');

  /// « Générer un parcours » sur la page de choix de la création.
  final generateButton = const _RouteEditorKey('generateButton');

  /// « Ouvrir la proposition » : une proposition attend dans le planificateur
  /// (ledger `MOB-187`).
  final proposalButton = const _RouteEditorKey('proposalButton');

  /// « Modifier le tracé », dans la section Tracé.
  final trackEditButton = const _RouteEditorKey('trackEditButton');

  /// Pourquoi « Tracer sur la carte » est désactivé : le quota du mois.
  final quotaMessage = const _RouteEditorKey('quotaMessage');

  /// La feuille d'un refus `PLANNER_QUOTA_REACHED`, et son « Fermer ».
  final quotaSheet = const _RouteEditorKey('quotaSheet');
  final quotaClose = const _RouteEditorKey('quotaClose');

  /// La carte d'aperçu d'un tracé dessiné.
  final plannerPreview = const _RouteEditorKey('plannerPreview');

  /// « Des modifications faites sur la carte n'ont pas été reprises ».
  final plannerUnvalidated = const _RouteEditorKey('plannerUnvalidated');

  /// L'état d'édition n'a pas pu être relu, ou le tracé a été enregistré sans
  /// ses points de contrôle.
  final plannerWarning = const _RouteEditorKey('plannerWarning');

  /// L'écran plein du planificateur.
  final plannerScreen = const _RouteEditorKey('plannerScreen');

  /// « Ne pas utiliser pour générer des parcours ».
  final excludedFromGenerator = const _RouteEditorKey('excludedFromGenerator');
}

class _RouteManageKey extends ValueKey<String> {
  const _RouteManageKey(String value) : super('routeManage_$value');
}

/// Les gestes d'organisateur de la fiche d'un parcours (ledger `MOB-79`).
class RouteManageKeys {
  /// Le stylo de la barre, seul bouton de qui gère le parcours : il ouvre
  /// « Gérer le parcours ».
  final editButton = const _RouteManageKey('editButton');

  // Les lignes du menu « Gérer le parcours ».
  final edit = const _RouteManageKey('edit');
  final retouch = const _RouteManageKey('retouch');
  final resize = const _RouteManageKey('resize');
  final moveEnd = const _RouteManageKey('moveEnd');
  final replaceGpx = const _RouteManageKey('replaceGpx');
  final duplicate = const _RouteManageKey('duplicate');

  /// « Modifier une copie », pour qui ne peut pas modifier le parcours.
  final editCopy = const _RouteManageKey('editCopy');
  final delete = const _RouteManageKey('delete');
  final restore = const _RouteManageKey('restore');
  final purge = const _RouteManageKey('purge');
  final report = const _RouteManageKey('report');

  /// La feuille « Suppression définitive impossible » : le parcours sert
  /// encore, et elle liste où.
  final purgeBlockedSheet = const _RouteManageKey('purgeBlockedSheet');
  ValueKey<String> purgeBlockedUsage(String type, String slug, int index) =>
      _RouteManageKey('purgeBlockedUsage_${type}_${slug}_$index');
  final purgeBlockedCounts = const _RouteManageKey('purgeBlockedCounts');

  /// Le bandeau d'une fiche supprimée.
  final deletedBanner = const _RouteManageKey('deletedBanner');

  /// La feuille « Dupliquer le parcours ».
  final duplicateSheet = const _RouteManageKey('duplicateSheet');
  final duplicateName = const _RouteManageKey('duplicateName');
  final duplicateSubmit = const _RouteManageKey('duplicateSubmit');
}

class _RouteWaypointsKey extends ValueKey<String> {
  const _RouteWaypointsKey(String value) : super('routeWaypoints_$value');
}

/// Les points de parcours d'une fiche (ledger `MOB-84`).
class RouteWaypointsKeys {
  /// La section « Points du parcours ».
  final section = const _RouteWaypointsKey('section');

  /// La feuille d'un point.
  final sheet = const _RouteWaypointsKey('sheet');

  /// Une ligne de la liste, par la clé du point.
  ValueKey<String> row(String key) => _RouteWaypointsKey('row_$key');
}

class _GpsSheetKey extends ValueKey<String> {
  const _GpsSheetKey(String value) : super('gpsSheet_$value');
}

/// La feuille « GPS » (`showGpsSheet`), le seul chemin par lequel un parcours
/// sort de l'app, et les bandeaux de son issue (`GpsExportRunner`). Les
/// boutons « GPS » qui l'ouvrent portent la clé de leur écran
/// (`keys.ride.groupGps`, `keys.rideGroup.gps`, `keys.routeDetail.gps`…).
class GpsSheetKeys {
  final sheet = const _GpsSheetKey('sheet');

  /// Ce qui part : « Groupe B · 78,0 km », le nom du parcours.
  final subtitle = const _GpsSheetKey('subtitle');

  /// Le libellé de la section « Vers un appareil » — absente sans service.
  final toDevice = const _GpsSheetKey('toDevice');

  /// La ligne d'un service connecté, par son `serviceType` (`GARMIN`…).
  ValueKey<String> service(String serviceType) =>
      _GpsSheetKey('service_$serviceType');

  /// « Enregistrer sur le téléphone » du GPX (Android seulement).
  final gpxSave = const _GpsSheetKey('gpxSave');

  /// « Envoyer vers une autre app » du GPX sur Android, « Partager » sur iOS.
  final gpxShare = const _GpsSheetKey('gpxShare');

  final fitSave = const _GpsSheetKey('fitSave');
  final fitShare = const _GpsSheetKey('fitShare');

  /// « Connecter un compteur », quand aucun service n'est connecté.
  final connectDevice = const _GpsSheetKey('connectDevice');

  /// Les bandeaux de l'issue de l'export, sur l'écran appelant.
  final successBanner = const _GpsSheetKey('successBanner');
  final errorBanner = const _GpsSheetKey('errorBanner');
}

class _RouteGeneratorKey extends ValueKey<String> {
  const _RouteGeneratorKey(String value) : super('routeGenerator_$value');
}

/// Le générateur de parcours (docs/LEDGER_*.md MOB-154).
class RouteGeneratorKeys {
  /// L'entrée « Générer un parcours » de la liste des parcours d'une équipe.
  final entryButton = const _RouteGeneratorKey('entryButton');
  final map = const _RouteGeneratorKey('map');
  final startField = const _RouteGeneratorKey('startField');
  final endSegments = const _RouteGeneratorKey('endSegments');
  final endField = const _RouteGeneratorKey('endField');
  final typeSegments = const _RouteGeneratorKey('typeSegments');
  final distanceSlider = const _RouteGeneratorKey('distanceSlider');
  final discoverySlider = const _RouteGeneratorKey('discoverySlider');
  final unpavedSegments = const _RouteGeneratorKey('unpavedSegments');
  ValueKey<String> bearing(String value) =>
      _RouteGeneratorKey('bearing_$value');
  final generateButton = const _RouteGeneratorKey('generateButton');
  final loading = const _RouteGeneratorKey('loading');
  final error = const _RouteGeneratorKey('error');
  final retryButton = const _RouteGeneratorKey('retryButton');
  ValueKey<String> card(int index) => _RouteGeneratorKey('card_$index');
  ValueKey<String> cardColor(int index) =>
      _RouteGeneratorKey('cardColor_$index');
  final moreButton = const _RouteGeneratorKey('moreButton');
  final useButton = const _RouteGeneratorKey('useButton');
  final pickHint = const _RouteGeneratorKey('pickHint');
}

class _RouteRetouchKey extends ValueKey<String> {
  const _RouteRetouchKey(String value) : super('routeRetouch_$value');
}

/// La retouche d'un parcours (docs/LEDGER_*.md MOB-185).
class RouteRetouchKeys {
  final map = const _RouteRetouchKey('map');
  final modeSegments = const _RouteRetouchKey('modeSegments');
  final minusButton = const _RouteRetouchKey('minusButton');
  final plusButton = const _RouteRetouchKey('plusButton');
  final targetValue = const _RouteRetouchKey('targetValue');
  final slider = const _RouteRetouchKey('slider');

  /// Un écart proposé depuis la longueur du parcours (±5, ±10 km).
  ValueKey<String> step(int delta) => _RouteRetouchKey('step_$delta');
  final resizeHelp = const _RouteRetouchKey('resizeHelp');
  final endPicked = const _RouteRetouchKey('endPicked');
  ValueKey<String> place(String id) => _RouteRetouchKey('place_$id');
  final submitButton = const _RouteRetouchKey('submitButton');
  final loading = const _RouteRetouchKey('loading');
  final error = const _RouteRetouchKey('error');
  final retryButton = const _RouteRetouchKey('retryButton');
  final moreAfterError = const _RouteRetouchKey('moreAfterError');
  final generatorButton = const _RouteRetouchKey('generatorButton');
  ValueKey<String> card(int index) => _RouteRetouchKey('card_$index');
  final moreButton = const _RouteRetouchKey('moreButton');
  final openButton = const _RouteRetouchKey('openButton');
  final editButton = const _RouteRetouchKey('editButton');
}
