import 'package:flutter/widgets.dart';

import '../../api/generated/export.dart' show Practice;

class _RideDetailKey extends ValueKey<String> {
  const _RideDetailKey(String value) : super('rideDetail_$value');
}

class RideDetailKeys {
  /// Le bandeau du non-membre (« Rejoignez cette équipe… », ou l'équipe
  /// privée d'une sortie lue par lien, docs/LEDGER_*.md MOB-137).
  final notMemberBanner = const _RideDetailKey('notMemberBanner');

  /// « Voir l'équipe » dans ce bandeau, absent quand l'équipe n'est pas
  /// consultable.
  final viewTeamButton = const _RideDetailKey('viewTeamButton');

  /// La ligne d'équipe au-dessus du titre.
  final teamLine = const _RideDetailKey('teamLine');

  /// Le retour de la barre du détail.
  final backButton = const _RideDetailKey('backButton');

  /// Le bandeau « Sortie annulée » sous l'identité.
  final cancelledBanner = const _RideDetailKey('cancelledBanner');

  /// Le badge « Terminée » d'une sortie arrivée (`ridePhase` terminée).
  final finishedBadge = const _RideDetailKey('finishedBadge');

  /// Le badge « En cours » d'une sortie partie et pas encore arrivée
  /// (`ridePhase`, SYNTHESE §6.2, ledger `MOB-134`).
  final underWayBadge = const _RideDetailKey('underWayBadge');

  /// Le bloc de départ sous l'identité (ledger `MOB-113`).
  final departureBlock = const _RideDetailKey('departureBlock');

  /// « Parcours à venir », sur une sortie solo publiée sans parcours.
  final routePending = const _RideDetailKey('routePending');

  /// « Cols et montées » de la vue « Tous » d'une sortie à plusieurs groupes :
  /// une colonne par parcours, une ligne par montée (ledger `MOB-266`).
  final climbsOverview = const _RideDetailKey('climbsOverview');
  ValueKey<String> climbsColumn(String id) =>
      _RideDetailKey('climbsColumn_$id');
  ValueKey<String> climbsRow(String id, int n) =>
      _RideDetailKey('climbsRow_${id}_$n');

  /// La pastille de la carte des groupes, qui nomme le groupe sélectionné.
  final groupsMapPill = const _RideDetailKey('groupsMapPill');

  /// L'interrupteur sous la carte d'une sortie : il colore ses tracés, son
  /// plein écran et son profil (ledgers `MOB-105`, `MOB-224`).
  final mapColorBy = const _RideDetailKey('mapColorBy');

  final loadError = const _RideDetailKey('loadError');

  /// « Réessayer » de l'état d'erreur.
  final loadErrorRetryButton = const _RideDetailKey('loadErrorRetryButton');

  /// Le `⋯` de l'app bar : signaler la sortie.
  final moreButton = const _RideDetailKey('moreButton');

  /// « Voir les 31 personnes inscrites », sous les cartes de groupe d'une
  /// sortie à plusieurs groupes : les personnes de toute la sortie.
  final participantsButton = const _RideDetailKey('participantsButton');

  final title = const _RideDetailKey('title');

  /// Le bandeau d'échec d'inscription de la section Groupes, quel qu'en soit
  /// le motif.
  final registrationFailure = const _RideDetailKey('registrationFailure');

  /// Les sections du détail d'une sortie solo ou sans groupe, dans l'ordre
  /// des maquettes `sortie-solo-mobile-cible` et
  /// `sortie-sans-groupe-mobile-cible` (ledger `MOB-134`) : bloc de départ
  /// ([departureBlock]), tuiles, « Parcours », « Description », « Personnes
  /// inscrites » (solo), « Météo », « Commentaires ».
  ///
  /// Une sortie à plusieurs groupes (lot 8, maquettes
  /// `sortie-groupes-meme-heure-mobile-cible`,
  /// `sortie-groupes-heures-differentes-mobile-cible`) : bloc de départ,
  /// tuiles « Votre groupe : B » ([statTiles], seulement inscrite),
  /// « Parcours », « Description », « Groupes » ([groupsSection]),
  /// « Météo », « Commentaires ».
  final statTiles = const _RideDetailKey('statTiles');
  final routeSection = const _RideDetailKey('routeSection');
  final descriptionSection = const _RideDetailKey('descriptionSection');
  final participantsSection = const _RideDetailKey('participantsSection');
  final groupsSection = const _RideDetailKey('groupsSection');

  /// « Choisir un groupe », collé en bas de « Tous » (ledger `MOB-309`).
  final chooseGroup = const _RideDetailKey('chooseGroup');

  /// Le bloc « Météo » de ces détails, attente comprise — la cible du
  /// défilement « météo » (`?tab=weather` d'une page de groupe quittée pour
  /// le détail, ledger `MOB-69`). `weatherSection` est son titre.
  final weatherBlock = const _RideDetailKey('weatherBlock');

  /// L'attente du bloc « Météo », tant que la prévision se charge.
  final weatherLoading = const _RideDetailKey('weatherLoading');

  /// « Météo au départ » d'une sortie en brouillon (ledger `MOB-286`) : le
  /// bloc, son attente et sa phrase sous la prévision.
  final draftWeather = const _RideDetailKey('draftWeather');
  final draftWeatherPending = const _RideDetailKey('draftWeatherPending');
  final draftWeatherHint = const _RideDetailKey('draftWeatherHint');

  final commentsSection = const _RideDetailKey('commentsSection');

  /// Les lieux de départ et d'arrivée du bloc de départ, en liens
  /// d'itinéraire (`ridePlaceLinks`, ledger `MOB-134`).
  final startPlaceLink = const _RideDetailKey('startPlaceLink');
  final endPlaceLink = const _RideDetailKey('endPlaceLink');

  /// « Météo indisponible » (statut `UNAVAILABLE`, ou échec de l'appel).
  final weatherUnavailable = const _RideDetailKey('weatherUnavailable');

  /// « Réessayer » de la météo indisponible.
  final weatherRetryButton = const _RideDetailKey('weatherRetryButton');

  /// « Prévision disponible à partir du… ».
  final weatherNotYetAvailable = const _RideDetailKey('weatherNotYetAvailable');

  /// Le mot aux organisateurs : il manque un lieu ou un parcours.
  final weatherNoLocation = const _RideDetailKey('weatherNoLocation');

  /// Rien à montrer (`OUT_OF_RANGE`, `NO_LOCATION` pour un membre, statut
  /// inconnu) : la ligne sous le titre de la section Météo (`WeatherSection`,
  /// ledger `MOB-134`), ou l'état neutre de l'écran météo d'une étape.
  final weatherEmpty = const _RideDetailKey('weatherEmpty');

  /// Le crédit des prévisions (CC BY 4.0) : celui de la carte météo compacte,
  /// et le lien de la feuille « Source des prévisions météo ».
  final weatherAttribution = const _RideDetailKey('weatherAttribution');

  /// La section Météo d'un écran de détail (`WeatherSection`, ledger
  /// `MOB-134`) — son titre « Météo ».
  final weatherSection = const _RideDetailKey('weatherSection');

  /// La carte « Exposition au vent » de la section Météo.
  final weatherExposure = const _RideDetailKey('weatherExposure');

  /// « Météo le long du parcours » : le bloc replié (`PdlDisclosure`, à
  /// toucher pour déplier) ou, déplié d'office, son sous-titre.
  final weatherAlongRoute = const _RideDetailKey('weatherAlongRoute');

  /// « Prévision du mar. 10 nov. · 08:30 », au bas de la section Météo.
  final weatherForecastOf = const _RideDetailKey('weatherForecastOf');

  /// Le bouton ⓘ du bas de la section Météo : la source des prévisions.
  final weatherSourceButton = const _RideDetailKey('weatherSourceButton');

  /// La feuille qu'il ouvre.
  final weatherSourceSheet = const _RideDetailKey('weatherSourceSheet');

  /// « Prévisions pas encore disponibles le long du parcours » : étape sans
  /// prévision (`UNAVAILABLE`, `NOT_YET_AVAILABLE`, statut inconnu) ou sans point.
  final weatherLegUnavailable = const _RideDetailKey('weatherLegUnavailable');

  /// La ligne de résumé météo d'une carte (sortie, voyage, étape, groupe).
  final weatherSummary = const _RideDetailKey('weatherSummary');

  /// L'alerte « Pluie 60 % vers 11:00 » de la ligne de résumé météo.
  final weatherSummaryRainAlert = const _RideDetailKey(
    'weatherSummaryRainAlert',
  );

  /// La marque « Prévision ancienne » (`STALE`) de la ligne de résumé météo.
  final weatherSummaryStale = const _RideDetailKey('weatherSummaryStale');

  /// Un point de passage de la frise « Météo le long du parcours ».
  ValueKey<String> weatherCheckpoint(int index) =>
      _RideDetailKey('weatherCheckpoint_$index');

  /// La ligne météo, non cliquable, de la carte d'un groupe.
  ValueKey<String> groupWeatherLine(String groupId) =>
      _RideDetailKey('groupWeatherLine_$groupId');

  /// « Parcours à venir » d'un groupe qui n'a pas encore de parcours.
  ValueKey<String> groupRoutePending(String groupId) =>
      _RideDetailKey('groupRoutePending_$groupId');

  /// La ligne de départ d'un groupe à heure propre, sous son nom (ledger
  /// `BRAND-8`).
  ValueKey<String> groupDeparture(String groupId) =>
      _RideDetailKey('groupDeparture_$groupId');

  ValueKey<String> group(String groupId) => _RideDetailKey('group_$groupId');

  ValueKey<String> groupLeader(String groupId) =>
      _RideDetailKey('groupLeader_$groupId');

  /// La grappe d'avatars d'une carte de groupe (sans la personne capitaine).
  ValueKey<String> groupAvatars(String groupId) =>
      _RideDetailKey('groupAvatars_$groupId');

  /// « 11/12 personnes », sur la carte d'un groupe.
  ValueKey<String> groupCount(String groupId) =>
      _RideDetailKey('groupCount_$groupId');

  /// Le badge « J'y vais » à côté du nom, sur la carte de son groupe.
  ValueKey<String> groupGoingBadge(String groupId) =>
      _RideDetailKey('groupGoing_$groupId');

  /// La pastille de la pratique d'un groupe (ledger `MOB-199`).
  ValueKey<String> groupPracticeBadge(String groupId) =>
      _RideDetailKey('groupPractice_$groupId');

  /// « Rejoindre », en tête de la carte d'un groupe : inscrit nulle part.
  ValueKey<String> groupJoinButton(String groupId) =>
      _RideDetailKey('groupJoin_$groupId');

  /// « Changer pour A », en tête de la carte d'un groupe ouvert quand on est
  /// inscrit dans un autre (un seul appel, ledger `API-171`).
  ValueKey<String> groupSwitchButton(String groupId) =>
      _RideDetailKey('groupSwitch_$groupId');

  /// « Quitter le groupe », lien discret au pied de la carte de son groupe
  /// (ledger `MOB-134`, lot 8) — plus jamais à côté du chevron.
  ValueKey<String> groupLeaveButton(String groupId) =>
      _RideDetailKey('groupLeave_$groupId');

  /// Le bouton « GPS » de l'en-tête, pour le groupe où l'on roule
  /// ou le seul groupe de la sortie (docs/LEDGER_*.md MOB-184, WEB-286) — plus sur la carte d'un groupe.
  final gps = const _RideDetailKey('gps');

  /// Le « Complet » désactivé d'un groupe plein.
  ValueKey<String> groupFullButton(String groupId) =>
      _RideDetailKey('groupFull_$groupId');

  /// La barre de places sous la grappe d'une carte de groupe à maximum.
  ValueKey<String> groupSeatsBar(String groupId) =>
      _RideDetailKey('groupSeats_$groupId');

  /// « Voir tout », sur une carte de groupe dont la grappe affiche « +N ».
  ValueKey<String> groupViewAll(String groupId) =>
      _RideDetailKey('groupViewAll_$groupId');

  /// L'échec d'inscription, dans la carte du groupe concerné (règle R6).
  ValueKey<String> groupRegistrationFailure(String groupId) =>
      _RideDetailKey('groupFailure_$groupId');
}

class _RideGroupKey extends ValueKey<String> {
  const _RideGroupKey(String value) : super('rideGroup_$value');
}

/// La vue d'un groupe sur la page de sa sortie (ledgers `MOB-67`, `MOB-134`,
/// `MOB-244` — elle était une page à part) et les blocs que la page d'une
/// sortie solo partage avec elle.
class RideGroupViewKeys {
  /// La barre « Tous » + une pastille par groupe, épinglée sous l'identité
  /// d'une sortie à plusieurs groupes (ledger `MOB-244`).
  final bar = const _RideGroupKey('bar');

  /// La pastille « Tous » de [bar].
  final allChip = const _RideGroupKey('allChip');

  /// Les blocs de la vue d'un groupe, dans leur ordre : bloc de départ,
  /// tuiles de chiffres, « Parcours », « Personnes inscrites », « Météo ».
  final departureBlock = const _RideGroupKey('departureBlock');
  final statTiles = const _RideGroupKey('statTiles');

  /// La pastille de la pratique du groupe (ledger `MOB-199`).
  final practiceBadge = const _RideGroupKey('practiceBadge');
  final routeSection = const _RideGroupKey('routeSection');

  /// « Parcours à venir » de la page d'un groupe sans parcours.
  final routePending = const _RideGroupKey('routePending');
  final participantsSection = const _RideGroupKey('participantsSection');
  final weatherSection = const _RideGroupKey('weatherSection');

  /// L'attente de la section Météo, tant que la prévision se charge.
  final weatherLoading = const _RideGroupKey('weatherLoading');

  /// Le contrôle d'inscription du bloc de départ (`RideRegistrationControl`) :
  /// « Rejoindre », le badge « J'y vais », « Complet » désactivé, « Changer
  /// pour A ». Le même sur le détail d'une sortie solo (ledger `MOB-134`).
  final joinButton = const _RideGroupKey('joinButton');
  final goingBadge = const _RideGroupKey('goingBadge');
  final switchButton = const _RideGroupKey('switchButton');

  /// « Quitter le groupe », au pied de « Personnes inscrites » — page d'un
  /// groupe, détail d'une sortie solo.
  final leaveButton = const _RideGroupKey('leaveButton');

  /// « Complet », bouton désactivé du contrôle d'inscription.
  final fullBadge = const _RideGroupKey('fullBadge');

  /// Les places : la barre de places et « 13 places restantes » de
  /// « Personnes inscrites ».
  final participantsCount = const _RideGroupKey('participantsCount');

  /// Le capitaine désigné — absent quand `leader` est nul.
  final leader = const _RideGroupKey('leader');

  /// La grappe d'avatars de « Personnes inscrites », sans le capitaine.
  final participantsAvatars = const _RideGroupKey('participantsAvatars');

  /// L'interrupteur Pente | Revêtement | Météo sous la carte du groupe
  /// (ledger `MOB-105`), partagé par la carte, son plein écran et le profil.
  final mapColorBy = const _RideGroupKey('mapColorBy');

  /// Le titre « Météo au départ de … » de la section Météo (ledger `BRAND-8`).
  final departureWeatherTitle = const _RideGroupKey('departureWeatherTitle');

  /// La goutte de l'alerte pluie sur la carte, encastrée ou plein écran
  /// (ledgers `MOB-92`, `MOB-107`).
  final weatherMapRainDrop = const _RideGroupKey('weatherMapRainDrop');

  /// La feuille du détail d'une pastille ou de la goutte.
  final weatherMapSheet = const _RideGroupKey('weatherMapSheet');

  /// La pastille météo d'un point de passage, par son `index`.
  ValueKey<String> weatherMapPastille(int index) =>
      _RideGroupKey('weatherMapPastille_$index');

  /// « Voir toutes les personnes inscrites », qui ouvre `ParticipantsSheet`.
  final viewAllParticipants = const _RideGroupKey('viewAllParticipants');

  /// Le bouton « GPS » du parcours du groupe (page d'un groupe, sortie solo).
  final gps = const _RideGroupKey('gps');

  /// Le lien d'un groupe supprimé ou inconnu : la page s'ouvre sur « Tous »
  /// sous ce bandeau.
  final notFound = const _RideGroupKey('notFound');

  /// La pastille d'un groupe dans [bar].
  ValueKey<String> groupChip(String groupId) =>
      _RideGroupKey('groupChip_$groupId');

  /// L'échantillon de la couleur du tracé dans la pastille d'un groupe qui a
  /// un parcours (ledger `MOB-245`).
  ValueKey<String> groupChipSwatch(String groupId) =>
      _RideGroupKey('groupChipSwatch_$groupId');
}

class _RideRouteKey extends ValueKey<String> {
  const _RideRouteKey(String value) : super('rideRoute_$value');
}

/// La section « Parcours » d'une sortie (`RideRouteSection`, ledger
/// `MOB-134`) : la page d'un groupe, la sortie solo et la sortie sans
/// groupe.
class RideRouteSectionKeys {
  /// Le bouton ⓘ de « Profil » et sa feuille (la source des altitudes).
  final profileSource = const _RideRouteKey('profileSource');
  final profileSourceSheet = const _RideRouteKey('profileSourceSheet');

  /// Le bouton ⓘ de la légende du revêtement (OpenStreetMap).
  final surfaceSource = const _RideRouteKey('surfaceSource');

  /// « Détails », qui pousse la fiche du parcours.
  final details = const _RideRouteKey('details');

  /// « Points du parcours », replié.
  final waypoints = const _RideRouteKey('waypoints');

  /// « Cols et montées » du parcours du groupe, replié (ledger `MOB-266`).
  final climbs = const _RideRouteKey('climbs');
}

class _RideEditorKey extends ValueKey<String> {
  const _RideEditorKey(String value) : super('rideEditor_$value');
}

/// Les six clés d'une carte de groupe, que l'éditeur de sortie et celui de
/// modèle (ledger `MOB-78`) fournissent chacun avec leur préfixe : les deux
/// peuvent coexister dans la pile (éditeur de sortie, feuille, liste, modèle).
abstract interface class GroupEditorKeys {
  ValueKey<String> group(int index);
  ValueKey<String> groupName(int index);
  ValueKey<String> groupSpeed(int index);
  ValueKey<String> groupMax(int index);
  ValueKey<String> groupTime(int index);
  ValueKey<String> groupRemove(int index);

  /// La puce d'une pratique (`ROAD`, `GRAVEL`, `MTB`) sur la carte d'un
  /// groupe (ledger `MOB-199`).
  ValueKey<String> groupPractice(int index, Practice practice);

  /// La pastille de la pratique dans l'en-tête de la carte.
  ValueKey<String> groupPracticeBadge(int index);
}

/// L'éditeur de sortie, création et modification (ledger `MOB-80`).
class RideEditorKeys implements GroupEditorKeys {
  final forbidden = const _RideEditorKey('forbidden');
  final templateLosses = const _RideEditorKey('templateLosses');
  final loadError = const _RideEditorKey('loadError');
  final saveButton = const _RideEditorKey('saveButton');
  final errorBanner = const _RideEditorKey('errorBanner');
  final staleBanner = const _RideEditorKey('staleBanner');
  final templateButton = const _RideEditorKey('templateButton');
  final nameField = const _RideEditorKey('nameField');
  final slugRow = const _RideEditorKey('slugRow');
  final slugField = const _RideEditorKey('slugField');
  final slugSave = const _RideEditorKey('slugSave');
  final markdownField = const _RideEditorKey('markdownField');
  final markdownPreview = const _RideEditorKey('markdownPreview');
  final logoButton = const _RideEditorKey('logoButton');
  final imageAddButton = const _RideEditorKey('imageAddButton');
  final attachmentAddButton = const _RideEditorKey('attachmentAddButton');
  final dateRow = const _RideEditorKey('dateRow');
  final timeRow = const _RideEditorKey('timeRow');
  final earlyGroupNotice = const _RideEditorKey('earlyGroup');
  final earlyGroupMove = const _RideEditorKey('earlyGroupMove');
  final startPlaceRow = const _RideEditorKey('startPlaceRow');
  final endPlaceRow = const _RideEditorKey('endPlaceRow');
  final tagsRow = const _RideEditorKey('tagsRow');
  final visibility = const _RideEditorKey('visibility');
  final status = const _RideEditorKey('status');
  final publishAtRow = const _RideEditorKey('publishAtRow');
  final addGroupButton = const _RideEditorKey('addGroupButton');
  final pickerSearch = const _RideEditorKey('pickerSearch');

  /// « Gérer les modèles », en pied de la feuille « Choisir un modèle »
  /// (ledger `MOB-78`).
  final manageTemplatesButton = const _RideEditorKey('manageTemplatesButton');

  /// « Créer un lieu », en pied du sélecteur de lieu (ledger `API-234`).
  final createPlaceButton = const _RideEditorKey('createPlaceButton');

  @override
  ValueKey<String> group(int index) => _RideEditorKey('group_$index');
  @override
  ValueKey<String> groupName(int index) => _RideEditorKey('groupName_$index');
  @override
  ValueKey<String> groupSpeed(int index) => _RideEditorKey('groupSpeed_$index');
  @override
  ValueKey<String> groupMax(int index) => _RideEditorKey('groupMax_$index');
  @override
  ValueKey<String> groupTime(int index) => _RideEditorKey('groupTime_$index');
  ValueKey<String> groupLeader(int index) =>
      _RideEditorKey('groupLeader_$index');
  ValueKey<String> groupRoute(int index) => _RideEditorKey('groupRoute_$index');
  @override
  ValueKey<String> groupRemove(int index) =>
      _RideEditorKey('groupRemove_$index');
  @override
  ValueKey<String> groupPractice(int index, Practice practice) =>
      _RideEditorKey('groupPractice_${index}_${practice.json}');
  @override
  ValueKey<String> groupPracticeBadge(int index) =>
      _RideEditorKey('groupPracticeBadge_$index');
  ValueKey<String> pickerOption(String id) => _RideEditorKey('option_$id');
}

class _RideTemplateKey extends ValueKey<String> {
  const _RideTemplateKey(String value) : super('rideTemplates_$value');
}

/// La liste des modèles de sortie, son menu et ses états (ledger `MOB-78`).
class RideTemplateKeys {
  final forbidden = const _RideTemplateKey('forbidden');
  final loadError = const _RideTemplateKey('loadError');
  final newButton = const _RideTemplateKey('newButton');
  final searchField = const _RideTemplateKey('searchField');
  final count = const _RideTemplateKey('count');
  final empty = const _RideTemplateKey('empty');
  final emptyNewButton = const _RideTemplateKey('emptyNewButton');
  final noResults = const _RideTemplateKey('noResults');
  final clearSearchButton = const _RideTemplateKey('clearSearchButton');
  final menuCreateRide = const _RideTemplateKey('menuCreateRide');
  final menuEdit = const _RideTemplateKey('menuEdit');
  final menuDelete = const _RideTemplateKey('menuDelete');

  /// La carte d'un modèle, par son slug.
  ValueKey<String> card(String slug) => _RideTemplateKey('card_$slug');

  /// Le `⋯` de la carte d'un modèle, par son slug.
  ValueKey<String> moreButton(String slug) => _RideTemplateKey('more_$slug');

  /// « Brouillon » ou « Annulé » sur la carte d'un modèle — jamais « Publié »
  /// (règles R1, R12).
  ValueKey<String> statusBadge(String slug) => _RideTemplateKey('status_$slug');

  /// La description d'un modèle, sur deux lignes (règle R12).
  ValueKey<String> description(String slug) =>
      _RideTemplateKey('description_$slug');

  /// « A 28 km/h · B 25 km/h » sur la carte d'un modèle (règle R12).
  ValueKey<String> groupsLine(String slug) => _RideTemplateKey('groups_$slug');
}

class _RideTemplateEditorKey extends ValueKey<String> {
  const _RideTemplateEditorKey(String value)
    : super('rideTemplateEditor_$value');
}

/// L'éditeur de modèle de sortie, création et modification (ledger `MOB-78`).
class RideTemplateEditorKeys implements GroupEditorKeys {
  final saveButton = const _RideTemplateEditorKey('saveButton');
  final errorBanner = const _RideTemplateEditorKey('errorBanner');
  ValueKey<String> routeUnavailable(int index) =>
      _RideTemplateEditorKey('routeUnavailable_$index');
  ValueKey<String> leaderUnavailable(int index) =>
      _RideTemplateEditorKey('leaderUnavailable_$index');
  final nameField = const _RideTemplateEditorKey('nameField');
  final nextNumberField = const _RideTemplateEditorKey('nextNumberField');
  final markdownField = const _RideTemplateEditorKey('markdownField');
  final tagsRow = const _RideTemplateEditorKey('tagsRow');
  final visibility = const _RideTemplateEditorKey('visibility');
  final status = const _RideTemplateEditorKey('status');
  final addGroupButton = const _RideTemplateEditorKey('addGroupButton');

  @override
  ValueKey<String> group(int index) => _RideTemplateEditorKey('group_$index');
  @override
  ValueKey<String> groupName(int index) =>
      _RideTemplateEditorKey('groupName_$index');
  @override
  ValueKey<String> groupSpeed(int index) =>
      _RideTemplateEditorKey('groupSpeed_$index');
  @override
  ValueKey<String> groupMax(int index) =>
      _RideTemplateEditorKey('groupMax_$index');
  @override
  ValueKey<String> groupTime(int index) =>
      _RideTemplateEditorKey('groupTime_$index');
  @override
  ValueKey<String> groupRemove(int index) =>
      _RideTemplateEditorKey('groupRemove_$index');
  @override
  ValueKey<String> groupPractice(int index, Practice practice) =>
      _RideTemplateEditorKey('groupPractice_${index}_${practice.json}');
  @override
  ValueKey<String> groupPracticeBadge(int index) =>
      _RideTemplateEditorKey('groupPracticeBadge_$index');
}

class _RideManageKey extends ValueKey<String> {
  const _RideManageKey(String value) : super('rideManage_$value');
}

/// Les gestes d'organisateur du détail d'une sortie (ledger `MOB-80`).
class RideManageKeys {
  final editButton = const _RideManageKey('editButton');
  final publish = const _RideManageKey('publish');
  final message = const _RideManageKey('message');
  final unpublish = const _RideManageKey('unpublish');
  final cancel = const _RideManageKey('cancel');
  final reinstate = const _RideManageKey('reinstate');
  final delete = const _RideManageKey('delete');
  final restore = const _RideManageKey('restore');
  final purge = const _RideManageKey('purge');
  final report = const _RideManageKey('report');
  final deletedBanner = const _RideManageKey('deletedBanner');

  /// Dans la confirmation d'annulation : qui reçoit le push, et le message à
  /// copier (ledger `NOTIF-34`).
  final cancelReach = const _RideManageKey('cancelReach');
  final copyMessage = const _RideManageKey('copyMessage');
}

class _RichEditorKey extends ValueKey<String> {
  const _RichEditorKey(String value) : super('richEditor_$value');
}

/// L'éditeur riche en plein écran, partagé par tous les formulaires
/// (`RichMarkdownEditorField`, ledger `MOB-160`) : le champ de chaque
/// formulaire garde sa propre clé (`markdownField`).
class RichEditorKeys {
  final back = const _RichEditorKey('back');
  final screen = const _RichEditorKey('screen');

  /// Une action de tableau de la barre d'outils, par sa commande
  /// (`insertTable`, `rowAfter`…, ledger `MOB-161`).
  Key tableTool(String command) => _RichEditorKey('tableTool_$command');
}

class _RideMessageKey extends ValueKey<String> {
  const _RideMessageKey(String value) : super('rideMessage_$value');
}

/// La feuille « Écrire aux personnes inscrites » (ledger `NOTIF-33`).
class RideMessageKeys {
  final messageField = const _RideMessageKey('messageField');
  final sendButton = const _RideMessageKey('sendButton');
  final error = const _RideMessageKey('error');
  final everyone = const _RideMessageKey('everyone');

  Key group(String groupId) => _RideMessageKey('group_$groupId');
}

class _RideStoryKey extends ValueKey<String> {
  const _RideStoryKey(String value) : super('rideStory_$value');
}

/// « Après la sortie » (ledger `API-347`) : la section de la page et sa
/// feuille.
class RideStoryKeys {
  final section = const _RideStoryKey('section');

  /// « Réessayer » d'une lecture ratée.
  final retry = const _RideStoryKey('retry');
  final turnout = const _RideStoryKey('turnout');
  final text = const _RideStoryKey('text');
  final save = const _RideStoryKey('save');
  final cancel = const _RideStoryKey('cancel');
  final error = const _RideStoryKey('error');

  /// « Voir le texte enregistré » après un conflit, et le texte relu.
  final showSaved = const _RideStoryKey('showSaved');
  final saved = const _RideStoryKey('saved');

  Key card(String groupId) => _RideStoryKey('card_$groupId');

  /// « Raconter la sortie » ou « Modifier ».
  Key edit(String groupId) => _RideStoryKey('edit_$groupId');

  /// Le `⋯` d'une carte : signaler le texte.
  Key more(String groupId) => _RideStoryKey('more_$groupId');
}

class _RollCallKey extends ValueKey<String> {
  const _RollCallKey(String value) : super('rollCall_$value');
}

/// Le pointage au départ (ledger `API-348`) : le bouton de la sortie, la page
/// et les bandeaux.
class RollCallKeys {
  final open = const _RollCallKey('open');
  final page = const _RollCallKey('page');
  final back = const _RollCallKey('back');
  final count = const _RollCallKey('count');
  final empty = const _RollCallKey('empty');
  final error = const _RollCallKey('error');
  final retry = const _RollCallKey('retry');
  final pending = const _RollCallKey('pending');
  final sendNow = const _RollCallKey('sendNow');
  final lost = const _RollCallKey('lost');
  final write = const _RollCallKey('write');

  ValueKey<String> person(String userId) => _RollCallKey('person_$userId');
}
