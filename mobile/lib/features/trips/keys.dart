import 'package:flutter/widgets.dart';

class _TripKey extends ValueKey<String> {
  const _TripKey(String value) : super('trip_$value');
}

class TripDetailKeys {
  /// Le bandeau du non-membre (« Rejoignez cette équipe… », ou l'équipe
  /// privée d'un voyage lu par lien, docs/LEDGER_*.md MOB-137).
  final notMemberBanner = const _TripKey('notMemberBanner');

  /// Le nom du voyage, en tête de l'écran 24.
  final title = const _TripKey('title');

  /// Le badge « Terminé » d'un voyage passé.
  final finishedBadge = const _TripKey('finishedBadge');

  /// Le badge « En cours », entre le premier départ et la dernière arrivée.
  final underWayBadge = const _TripKey('underWayBadge');

  /// Le bandeau « Voyage annulé ».
  final cancelledBanner = const _TripKey('cancelledBanner');

  /// « Rejoindre » : à droite de l'heure du bloc de départ sur « Tous », sous
  /// les badges de l'identité sur la vue d'une étape (ledger `MOB-261`).
  final joinButton = const _TripKey('join');

  /// Le badge « J'y vais », à la même place que [joinButton].
  final goingBadge = const _TripKey('goingBadge');

  /// Le lien « Se désinscrire », au pied de « Personnes inscrites ».
  final leaveButton = const _TripKey('leave');

  /// Le `⋯` de l'app bar : signaler le voyage.
  final moreButton = const _TripKey('moreButton');

  /// La section « Personnes inscrites ».
  final participants = const _TripKey('participants');

  /// La grappe d'avatars de « Personnes inscrites ».
  final participantsAvatars = const _TripKey('participantsAvatars');

  /// « Voir toutes les personnes inscrites » : la feuille des inscriptions.
  final viewAllParticipants = const _TripKey('viewAllParticipants');

  /// Les tuiles de chiffres, sous le bloc de départ.
  final statTiles = const _TripKey('statTiles');

  /// La section « Parcours » : carte, interrupteur, profil.
  final routeSection = const _TripKey('routeSection');

  /// L'ⓘ du profil : la source des altitudes.
  final profileSource = const _TripKey('profileSource');

  /// La section « Description ».
  final descriptionSection = const _TripKey('descriptionSection');

  /// La section « Étapes ».
  final stagesSection = const _TripKey('stagesSection');

  /// Le fil de commentaires du voyage.
  final commentsSection = const _TripKey('commentsSection');

  /// Le lieu de départ de la première étape, dans le bloc de départ : un lien
  /// d'itinéraire.
  final startPlaceLink = const _TripKey('startPlaceLink');

  /// La carte d'une étape dans la liste du voyage.
  ValueKey<String> stageCard(String stageSlug) =>
      _TripKey('stageCard_$stageSlug');

  /// La ligne de départ d'une carte d'étape : « sam. 12 avr. · 09:00 »
  /// (ledger `MOB-134`).
  ValueKey<String> stageDeparture(String stageSlug) =>
      _TripKey('stageDeparture_$stageSlug');

  /// « Départ → Arrivée » sur la carte d'une étape (règle R11).
  ValueKey<String> stagePlaces(String stageSlug) =>
      _TripKey('stagePlaces_$stageSlug');

  /// « GPS » dans la barre du haut : celui d'un voyage sans étapes qui a son
  /// propre parcours (docs/LEDGER_*.md WEB-286), ou celui de l'étape montrée
  /// sur la page du voyage (ledger `MOB-261`).
  final gps = const _TripKey('gps');

  /// La barre épinglée des étapes de la page d'un voyage (ledger `MOB-261`) :
  /// « Tous », puis une pastille par étape, dans l'ordre du voyage.
  final stageBar = const _TripKey('stageBar');

  /// La pastille « Tous » de la barre des étapes.
  final allChip = const _TripKey('allChip');

  /// La pastille d'une étape dans la barre, « 2 · sam. 14 ».
  ValueKey<String> stageChip(String stageSlug) =>
      _TripKey('stageChip_$stageSlug');

  /// L'échantillon de couleur du tracé d'une étape, en tête de sa pastille.
  ValueKey<String> stageChipSwatch(String stageSlug) =>
      _TripKey('stageChipSwatch_$stageSlug');

  /// Le bandeau « Cette étape n'existe plus » au-dessus de la barre, quand
  /// le lien ouvrait une étape que le voyage n'a pas (ou plus).
  final stageNotFound = const _TripKey('stageNotFound');

  /// « Parcours à venir » sur la vue d'une étape sans parcours.
  final stageRoutePending = const _TripKey('stageRoutePending');

  /// « Parcours à venir » sur la carte d'une étape de « Tous ».
  ValueKey<String> stageRoutePendingOnCard(String stageSlug) =>
      _TripKey('stageRoutePendingOnCard_$stageSlug');

  /// L'ancien « GPS » de la carte d'une étape : plus posé depuis le ledger
  /// `MOB-261` (le « GPS » de l'étape est dans l'en-tête de sa vue), gardé
  /// pour les tests qui vérifient son absence.
  ValueKey<String> stageGps(String stageSlug) =>
      _TripKey('stageGps_$stageSlug');

  /// La Météo des étapes sur « Tous » (ledger `MOB-261`) : une ligne par
  /// étape, ou, indisponible, son avis et « Réessayer ».
  final stagesWeather = const _TripKey('stagesWeather');
  final stagesWeatherUnavailable = const _TripKey('stagesWeatherUnavailable');

  /// La ligne d'une étape dans la Météo des étapes : elle ouvre l'étape sur
  /// sa météo.
  ValueKey<String> stagesWeatherRow(String stageSlug) =>
      _TripKey('stagesWeatherRow_$stageSlug');

  /// Sur « Tous », le lien vers le fil d'une étape qui a des commentaires ;
  /// sur la vue d'une étape, celui vers le fil du voyage (ledger `MOB-261`).
  ValueKey<String> stageThreadLink(String stageSlug) =>
      _TripKey('stageThreadLink_$stageSlug');
  final tripThreadLink = const _TripKey('tripThreadLink');

  /// Le bloc de départ du détail d'un voyage, sous le titre (BRANDING §7.8,
  /// ledger `BRAND-8`).
  final departureBlock = const _TripKey('departureBlock');

  /// Le bloc de départ du détail d'une étape (ledger `MOB-114`).
  final stageDepartureBlock = const _TripKey('stageDepartureBlock');

  /// Le nom de l'étape, en tête de l'écran 25.
  final stageTitle = const _TripKey('stageTitle');

  /// « Étape n sur N », le titre de la barre du haut de l'ancienne page d'une
  /// étape, retirée (ledger `MOB-261`) : ne sert plus qu'aux tests Patrol,
  /// repris au lot 7 du plan 2026-12-18-voyage-etapes-app.
  final stagePosition = const _TripKey('stagePosition');

  /// Les sections du détail d'une étape, dans l'ordre de la maquette
  /// `etape-mobile-cible` (ledger `MOB-134`, lot 11) : titre ([stageTitle]),
  /// bloc de départ ([stageDepartureBlock]), tuiles, « Parcours »,
  /// « Description », « Météo », « Commentaires ».
  final stageStatTiles = const _TripKey('stageStatTiles');
  final stageRouteSection = const _TripKey('stageRouteSection');
  final stageDescriptionSection = const _TripKey('stageDescriptionSection');
  final stageWeatherSection = const _TripKey('stageWeatherSection');
  final stageCommentsSection = const _TripKey('stageCommentsSection');

  /// « Points du parcours » et « Cols et montées », repliés sous la carte de
  /// l'étape.
  final stageWaypoints = const _TripKey('stageWaypoints');
  final stageClimbs = const _TripKey('stageClimbs');

  /// « Cols et montées du voyage » sur « Tous » (ledger `MOB-266`) : le
  /// résumé, une carte par étape, une ligne par montée.
  final climbsOverview = const _TripKey('climbsOverview');
  final climbsSummary = const _TripKey('climbsSummary');
  ValueKey<String> climbsStage(String stageId) =>
      _TripKey('climbsStage_$stageId');
  ValueKey<String> climbsRow(String stageId, int n) =>
      _TripKey('climbsRow_${stageId}_$n');

  /// Les lieux de départ et d'arrivée du bloc de départ d'une étape, en liens
  /// d'itinéraire.
  final stageStartPlaceLink = const _TripKey('stageStartPlaceLink');
  final stageEndPlaceLink = const _TripKey('stageEndPlaceLink');

  /// L'ancien rail d'étapes de la page d'étape, retirée (ledger `MOB-261`) :
  /// la clé ne sert plus qu'aux tests Patrol, repris au lot 7 du plan
  /// 2026-12-18-voyage-etapes-app.
  final stageRail = const _TripKey('stageRail');

  /// L'interrupteur Étapes | Météo sous la carte d'ensemble du voyage : chaque
  /// étape à sa couleur, ou colorée par son vent (ledgers `MOB-94`, `MOB-105`).
  final mapColorBy = const _TripKey('mapColorBy');

  /// Le même interrupteur, posé en bas du plein écran de la carte d'ensemble.
  final fullscreenMapColorBy = const _TripKey('fullscreenMapColorBy');

  /// Un segment de l'interrupteur de la carte d'ensemble, par
  /// `TripMapColorBy.name` (`stages`, `grade`, `surface`, `wind`,
  /// `difficulty`).
  ValueKey<String> mapColorByMode(String mode) => _TripKey('mapColorBy_$mode');

  /// L'interrupteur Pente | Revêtement | Météo sous la carte du détail d'une
  /// étape (ledger `MOB-105`).
  final stageMapColorBy = const _TripKey('stageMapColorBy');
}

class _TripEditorKey extends ValueKey<String> {
  const _TripEditorKey(String value) : super('tripEditor_$value');
}

/// L'éditeur de voyage, création et modification (ledger `MOB-162`).
class TripEditorKeys {
  final forbidden = const _TripEditorKey('forbidden');
  final loadError = const _TripEditorKey('loadError');
  final saveButton = const _TripEditorKey('saveButton');
  final errorBanner = const _TripEditorKey('errorBanner');
  final staleBanner = const _TripEditorKey('staleBanner');
  final nameField = const _TripEditorKey('nameField');
  final slugRow = const _TripEditorKey('slugRow');
  final markdownField = const _TripEditorKey('markdownField');
  final dateRow = const _TripEditorKey('dateRow');
  final timeRow = const _TripEditorKey('timeRow');
  final tagsRow = const _TripEditorKey('tagsRow');
  final visibility = const _TripEditorKey('visibility');
  final status = const _TripEditorKey('status');
  final publishAtRow = const _TripEditorKey('publishAtRow');
  final routeRow = const _TripEditorKey('routeRow');
  final addStageButton = const _TripEditorKey('addStageButton');

  /// La carte de l'étape de rang [index] (à partir de zéro), et ses champs.
  ValueKey<String> stage(int index) => _TripEditorKey('stage_$index');
  ValueKey<String> stageName(int index) => _TripEditorKey('stageName_$index');
  ValueKey<String> stageDate(int index) => _TripEditorKey('stageDate_$index');
  ValueKey<String> stageTime(int index) => _TripEditorKey('stageTime_$index');
  ValueKey<String> stageSpeed(int index) => _TripEditorKey('stageSpeed_$index');
  ValueKey<String> stageStartPlace(int index) =>
      _TripEditorKey('stageStartPlace_$index');
  ValueKey<String> stageEndPlace(int index) =>
      _TripEditorKey('stageEndPlace_$index');
  ValueKey<String> stageRoute(int index) => _TripEditorKey('stageRoute_$index');
  ValueKey<String> stageMarkdown(int index) =>
      _TripEditorKey('stageMarkdown_$index');
  ValueKey<String> stageUp(int index) => _TripEditorKey('stageUp_$index');
  ValueKey<String> stageDown(int index) => _TripEditorKey('stageDown_$index');
  ValueKey<String> stageRemove(int index) =>
      _TripEditorKey('stageRemove_$index');
}

class _TripManageKey extends ValueKey<String> {
  const _TripManageKey(String value) : super('tripManage_$value');
}

/// Les gestes d'organisateur du détail d'un voyage (ledger `MOB-162`).
class TripManageKeys {
  final editButton = const _TripManageKey('editButton');
  final publish = const _TripManageKey('publish');
  final unpublish = const _TripManageKey('unpublish');
  final cancel = const _TripManageKey('cancel');
  final reinstate = const _TripManageKey('reinstate');
  final delete = const _TripManageKey('delete');
  final restore = const _TripManageKey('restore');
  final purge = const _TripManageKey('purge');
  final report = const _TripManageKey('report');
  final deletedBanner = const _TripManageKey('deletedBanner');
}
