import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../rides/domain/ride_form.dart' show kRideMarkdownMaxLength;

/// Borne de `TeamRequest.name` au contrat. La présentation (`MediaDto`) a
/// celle de tous les textes : [kRideMarkdownMaxLength], le même DTO.
const int kTeamNameMaxLength = 200;

/// Le fuseau qu'une équipe reçoit du serveur quand la création n'en donne
/// pas (ledger `API-60`) — et celui que l'écran propose faute de mieux.
const String kTeamDefaultTimezone = 'Europe/Paris';

const MediaDto _emptyMedia = MediaDto(
  markdown: '',
  assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
);

/// Le formulaire d'une équipe : ce que `TeamRequest` porte — création
/// (docs/LEDGER_*.md MOB-165) et paramètres (ledger `MOB-166`).
///
/// **Le PUT réécrit tous les champs** : [TeamForm.fromTeam] reprend donc la
/// présentation **entière** (texte, logo, images, pièces jointes), la
/// position, le fuseau, la visibilité et tous les interrupteurs, et
/// [toRequest] construit un `TeamRequest` propre.
@immutable
class TeamForm {
  const TeamForm({
    required this.name,
    required this.media,
    required this.visibility,
    required this.timezone,
    required this.enableRoutes,
    required this.enableRides,
    required this.enableTrips,
    required this.enablePosts,
    required this.enableAds,
    required this.enableMemberDirectory,
    this.enableGroupCapacity = true,
    this.enableGroupLeader = true,
    required this.postsAsTeamByDefault,
    this.joinable = true,
    this.location,
    this.defaultStartPlaceId,
    this.defaultEndPlaceId,
  });

  /// Le formulaire vide du site (`CreateTeamPage`) : tous les modules actifs,
  /// sauf le trombinoscope — l'ouvrir à tous les membres est une décision, pas
  /// un défaut ; publications au nom de l'équipe ; visibilité `TEAM`, qui ne
  /// se choisit pas à la création. [timezone] est celui de la personne qui
  /// crée l'équipe.
  factory TeamForm.initial({required String timezone}) => TeamForm(
    name: '',
    media: _emptyMedia,
    visibility: Visibility.team,
    timezone: timezone,
    enableRoutes: true,
    enableRides: true,
    enableTrips: true,
    enablePosts: true,
    enableAds: true,
    enableMemberDirectory: false,
    enableGroupCapacity: true,
    enableGroupLeader: true,
    postsAsTeamByDefault: true,
  );

  /// L'équipe telle qu'elle est, prête à être réécrite.
  factory TeamForm.fromTeam(TeamDetailDto team) => TeamForm(
    name: team.name,
    media: team.about,
    visibility: Visibility.fromJson(team.visibility),
    timezone: team.timezone,
    enableRoutes: team.enableRoutes,
    enableRides: team.enableRides,
    enableTrips: team.enableTrips,
    enablePosts: team.enablePosts,
    enableAds: team.enableAds,
    enableMemberDirectory: team.enableMemberDirectory,
    enableGroupCapacity: team.enableGroupCapacity,
    enableGroupLeader: team.enableGroupLeader,
    postsAsTeamByDefault: team.postsAsTeamByDefault,
    joinable: team.joinable,
    location: team.geometry?.coordinates,
    defaultStartPlaceId: team.defaultStartPlace?.id,
    defaultEndPlaceId: team.defaultEndPlace?.id,
  );

  final String name;

  /// La présentation : texte, logo, images et pièces jointes.
  final MediaDto media;
  final Visibility visibility;

  /// Nom IANA (« Europe/Paris »).
  final String timezone;

  final bool enableRoutes;

  /// Sans parcours, ni sorties ni voyages : voir [withRoutes].
  final bool enableRides;
  final bool enableTrips;
  final bool enablePosts;
  final bool enableAds;
  final bool enableMemberDirectory;

  /// Taille maximale des groupes d'une sortie, et capitaine de groupe : deux
  /// réglages de l'équipe, réservés à son administration (ledger `API-237`).
  /// Éteints, ni l'affichage ni la saisie n'existent.
  final bool enableGroupCapacity;
  final bool enableGroupLeader;

  /// Où démarre la case « au nom de l'équipe » d'une nouvelle publication
  /// (ledger `API-6`). Sans effet tant que les publications sont coupées ;
  /// la valeur est gardée, comme au site.
  final bool postsAsTeamByDefault;

  /// « Permettre à tout le monde de rejoindre librement » : n'a de sens que
  /// pour une équipe publique ou non listée (docs/LEDGER_*.md API-228). Une
  /// équipe naît ouverte.
  final bool joinable;

  /// La position de l'équipe, dans l'ordre GeoJSON **`[longitude, latitude]`**,
  /// ou `null`.
  final List<double>? location;

  /// Les lieux de départ et d'arrivée que prend une nouvelle sortie de
  /// l'équipe (ledger `API-234`). Réservés à la modification : un lieu
  /// n'existe pas avant l'équipe. Le PUT les réécrit, `null` les retire.
  final String? defaultStartPlaceId;
  final String? defaultEndPlaceId;

  TeamForm copyWith({
    String? name,
    MediaDto? media,
    Visibility? visibility,
    String? timezone,
    bool? enableRides,
    bool? enableTrips,
    bool? enablePosts,
    bool? enableAds,
    bool? enableMemberDirectory,
    bool? enableGroupCapacity,
    bool? enableGroupLeader,
    bool? postsAsTeamByDefault,
    bool? joinable,
    List<double>? Function()? location,
    String? Function()? defaultStartPlaceId,
    String? Function()? defaultEndPlaceId,
  }) => TeamForm(
    name: name ?? this.name,
    media: media ?? this.media,
    visibility: visibility ?? this.visibility,
    timezone: timezone ?? this.timezone,
    enableRoutes: enableRoutes,
    // Une sortie et un voyage se créent sur un parcours.
    enableRides: enableRoutes && (enableRides ?? this.enableRides),
    enableTrips: enableRoutes && (enableTrips ?? this.enableTrips),
    enablePosts: enablePosts ?? this.enablePosts,
    enableAds: enableAds ?? this.enableAds,
    enableMemberDirectory: enableMemberDirectory ?? this.enableMemberDirectory,
    enableGroupCapacity: enableGroupCapacity ?? this.enableGroupCapacity,
    enableGroupLeader: enableGroupLeader ?? this.enableGroupLeader,
    postsAsTeamByDefault: postsAsTeamByDefault ?? this.postsAsTeamByDefault,
    joinable: joinable ?? this.joinable,
    location: location == null ? this.location : location(),
    defaultStartPlaceId: defaultStartPlaceId == null
        ? this.defaultStartPlaceId
        : defaultStartPlaceId(),
    defaultEndPlaceId: defaultEndPlaceId == null
        ? this.defaultEndPlaceId
        : defaultEndPlaceId(),
  );

  /// Active ou coupe les parcours. Les couper coupe aussi les sorties et les
  /// voyages, comme au site ; les rétablir ne les rallume pas : c'est un
  /// choix à refaire.
  TeamForm withRoutes(bool enabled) => TeamForm(
    name: name,
    media: media,
    visibility: visibility,
    timezone: timezone,
    enableRoutes: enabled,
    enableRides: enabled && enableRides,
    enableTrips: enabled && enableTrips,
    enablePosts: enablePosts,
    enableAds: enableAds,
    enableMemberDirectory: enableMemberDirectory,
    enableGroupCapacity: enableGroupCapacity,
    enableGroupLeader: enableGroupLeader,
    postsAsTeamByDefault: postsAsTeamByDefault,
    joinable: joinable,
    location: location,
    defaultStartPlaceId: defaultStartPlaceId,
    defaultEndPlaceId: defaultEndPlaceId,
  );

  /// La requête, création comme modification.
  TeamRequest toRequest() {
    final List<double>? point = location;
    return TeamRequest(
      name: name.trim(),
      media: media,
      visibility: visibility.toJson(),
      enableTrips: enableTrips,
      enableAds: enableAds,
      enablePosts: enablePosts,
      enableRides: enableRides,
      enableRoutes: enableRoutes,
      enableMemberDirectory: enableMemberDirectory,
      enableGroupCapacity: enableGroupCapacity,
      enableGroupLeader: enableGroupLeader,
      postsAsTeamByDefault: postsAsTeamByDefault,
      joinable: joinable,
      geometry: point == null
          ? null
          : TeamRequestGeometry(
              type: TeamRequestGeometryTypeType.point,
              coordinates: point,
            ),
      timezone: timezone,
      defaultStartPlaceId: defaultStartPlaceId,
      defaultEndPlaceId: defaultEndPlaceId,
    );
  }

  // --- Validation : les contraintes de `TeamRequest`, lues avant d'envoyer.

  /// 1 à [kTeamNameMaxLength] caractères, dont au moins un non blanc.
  bool get nameValid {
    final int length = name.trim().length;
    return length >= 1 && length <= kTeamNameMaxLength;
  }

  bool get markdownValid => media.markdown.length <= kRideMarkdownMaxLength;

  bool get timezoneValid => timezone.trim().isNotEmpty;

  bool get isValid => nameValid && markdownValid && timezoneValid;
}
