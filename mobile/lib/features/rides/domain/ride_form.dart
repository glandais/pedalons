import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart';

import '../../../api/generated/export.dart';
import '../../../core/utils/formatters.dart';
import '../../visibility/domain/content_visibility.dart';

/// Bornes de `RideRequest` et `GroupRequest` au contrat.
const int kRideNameMinLength = 3;
const int kRideNameMaxLength = 200;
const int kRideMarkdownMaxLength = 100000;
const int kRideGroupNameMaxLength = 200;
const int kRideMaxTags = 10;

/// Le dimanche, 8 h : la sortie que le site propose par défaut
/// (`nextWeekdayWallTime(7, 8, team.timezone)`).
const int kDefaultRideWeekday = DateTime.sunday;
const int kDefaultRideHour = 8;

final DateFormat _wallFormat = DateFormat("yyyy-MM-dd'T'HH:mm:ss");
final DateFormat _wallDateFormat = DateFormat('yyyy-MM-dd');

/// Une heure murale du contrat (`EventDateTime`, « 2026-10-11T08:00:00 »,
/// **sans** offset) depuis les champs d'un `DateTime` — qui doit être une
/// heure murale déjà convertie ([AppFormatters.toZoneTime]), jamais un
/// instant UTC.
String wallTimeOf(DateTime wall) => _wallFormat.format(wall);

/// L'inverse : les champs d'une heure murale du contrat, `null` si illisible.
/// Le résultat est un `DateTime` local **porteur des champs**, à ne comparer
/// à rien (ledger `API-60`) ; il sert aux pickers et aux formateurs.
DateTime? parseWallTime(String? wall) {
  if (wall == null || wall.isEmpty) return null;
  final DateTime? parsed = DateTime.tryParse(wall);
  if (parsed == null) return null;
  // Un `Z` ou un offset serait refusé par le serveur ; s'il en arrive un
  // (transition), on garde ses champs tels quels.
  return DateTime(
    parsed.year,
    parsed.month,
    parsed.day,
    parsed.hour,
    parsed.minute,
    parsed.second,
  );
}

/// L'instant [iso] du contrat réécrit en heure murale de [zone] — ce que le
/// PUT attend pour `dateTime` et `publishAt` (`instantToWallTime` au site).
String? instantToWallTime(String? iso, String zone) {
  final DateTime? wall = AppFormatters.tryParseZoneTime(iso, zone);
  return wall == null ? null : wallTimeOf(wall);
}

/// Le prochain [weekday] à [hour] h dans [zone], J+7 si c'est aujourd'hui :
/// le site fait pareil (`nextWeekdayWallTime`). [now] est un instant.
String nextWeekdayWallTime(
  int weekday,
  int hour,
  String zone, {
  DateTime? now,
}) {
  final DateTime today = AppFormatters.toZoneTime(
    (now ?? DateTime.now()).toUtc(),
    zone,
  );
  int days = (weekday - today.weekday + 7) % 7;
  if (days == 0) days = 7;
  // Sur les champs, pas sur un instant : un changement d'heure entre les
  // deux jours ne doit pas déplacer 08:00.
  final DateTime day = DateTime(today.year, today.month, today.day + days);
  return '${_wallDateFormat.format(day)}T${hour.toString().padLeft(2, '0')}:00:00';
}

/// « HH:mm » en minutes depuis minuit.
int _minutesOf(String time) =>
    int.parse(time.substring(0, 2)) * 60 + int.parse(time.substring(3, 5));

/// L'heure du premier départ d'un modèle, « HH:mm » : la plus tôt de ses
/// groupes, pas celle du premier dans l'ordre (docs/LEDGER_*.md WEB-408) ;
/// `null` quand aucun groupe n'a d'heure.
String? templateDepartureTime(RideTemplateDto template) {
  final List<String> times = <String>[
    for (final RideTemplateGroupDto g in template.groups)
      if ((g.time?.length ?? 0) >= 5) g.time!.substring(0, 5),
  ]..sort();
  return times.firstOrNull;
}

/// La prochaine occurrence (jamais aujourd'hui, lu dans [zone]) du jour de
/// semaine de [wall], à la même heure murale (`nextSameWeekday` au site).
String nextSameWeekday(DateTime wall, String zone, {DateTime? now}) {
  final DateTime today = AppFormatters.toZoneTime(
    (now ?? DateTime.now()).toUtc(),
    zone,
  );
  int days = (wall.weekday - today.weekday + 7) % 7;
  if (days == 0) days = 7;
  return wallTimeOf(
    DateTime(
      today.year,
      today.month,
      today.day + days,
      wall.hour,
      wall.minute,
      wall.second,
    ),
  );
}

/// Le départ proposé pour une sortie tirée de [template]
/// (docs/LEDGER_*.md MOB-306, `defaultDayFor` au site) : le jour de semaine et
/// l'heure de la dernière sortie de [pastRides] issue de ce modèle, sinon le
/// prochain dimanche à l'heure de son premier groupe, 08:00 sans aucune heure.
String defaultDepartureFor(
  RideTemplateDto template,
  Iterable<PublicationDtoRide> pastRides, {
  required String teamZone,
  DateTime? now,
}) {
  PublicationDtoRide? last;
  DateTime? lastAt;
  for (final PublicationDtoRide ride in pastRides) {
    if (ride.templateId != template.id) continue;
    final DateTime? at = DateTime.tryParse(ride.dateTime);
    if (at == null || (lastAt != null && !at.isAfter(lastAt))) continue;
    last = ride;
    lastAt = at;
  }
  if (last != null) {
    final DateTime? wall = AppFormatters.tryParseZoneTime(
      last.dateTime,
      last.timezone,
    );
    if (wall != null) return nextSameWeekday(wall, last.timezone, now: now);
  }
  final String sunday = nextWeekdayWallTime(
    kDefaultRideWeekday,
    kDefaultRideHour,
    teamZone,
    now: now,
  );
  final String? time = templateDepartureTime(template);
  return time == null ? sunday : '${sunday.substring(0, 11)}$time:00';
}

/// Au-delà de cet écart avant la sortie, l'heure d'un groupe est celle du
/// lendemain (règle du serveur, ledger `API-343`).
const int _kMaxEarlyGapMinutes = 12 * 60;

/// Des groupes partent avant l'heure de la sortie (docs/LEDGER_*.md MOB-306,
/// `EarlyGroupNotice` au site).
@immutable
class EarlyGroups {
  const EarlyGroups({
    required this.early,
    required this.nextDay,
    required this.following,
    required this.rideTime,
  });

  /// Les groupes en avance, du plus tôt au plus tard : index et « HH:mm ».
  final List<({int index, String time})> early;

  /// Les groupes plus de 12 h avant la sortie : ils partent le lendemain.
  final List<({int index, String time})> nextDay;

  /// Les index des groupes sans heure propre, qui suivent la sortie.
  final List<int> following;

  /// L'heure de la sortie, « HH:mm ».
  final String rideTime;

  /// L'heure proposée à la sortie, `null` quand aucun groupe n'est en avance.
  String? get proposedTime => early.isEmpty ? null : early.first.time;
}

/// La pratique d'un groupe telle que le contrat la donne (une chaîne), en
/// énumération ; `null` pour une absente **ou** une valeur que ce client ne
/// connaît pas encore — l'éditeur n'offre que les trois qu'il sait dire, et
/// une valeur inconnue s'efface donc à l'enregistrement.
Practice? practiceOf(String? json) {
  if (json == null) return null;
  final Practice p = Practice.fromJson(json);
  return p == Practice.$unknown ? null : p;
}

/// Un groupe dans l'éditeur. [id] est nul pour un groupe créé ici ; un
/// groupe qui avait un id le garde, sinon le serveur le supprimerait et en
/// créerait un autre — avec ses inscriptions en moins.
@immutable
class RideGroupForm {
  const RideGroupForm({
    this.id,
    required this.name,
    this.time,
    this.averageSpeed,
    this.maxParticipants,
    this.routeSlug,
    this.leaderId,
    this.practice,
  });

  factory RideGroupForm.fromDto(RideGroupDto group) => RideGroupForm(
    id: group.id,
    name: group.name,
    time: group.time,
    averageSpeed: group.averageSpeed,
    maxParticipants: group.maxParticipants,
    routeSlug: group.routeSlug,
    leaderId: group.leader?.id,
    practice: practiceOf(group.practice),
  );

  /// Depuis un modèle : un **nouveau** groupe, avec une copie du parcours et
  /// de la personne capitaine que le modèle garde (ledger `API-339`) — le
  /// serveur ne les rend que s'ils sont encore utilisables. La pratique aussi
  /// est reprise : c'est au client de la recopier (plan
  /// 2026-11-29-sortie-choix-du-parcours §8.1, ledger `MOB-199`).
  factory RideGroupForm.fromTemplate(RideTemplateGroupDto group) =>
      RideGroupForm(
        name: group.name,
        time: group.time,
        averageSpeed: group.averageSpeed,
        maxParticipants: group.maxParticipants,
        routeSlug: group.routeSlug,
        leaderId: group.leader?.id,
        practice: practiceOf(group.practice),
      );

  /// Le groupe d'un modèle **modifié** : contrairement à [fromTemplate], qui
  /// en fait un groupe neuf pour une sortie, l'[id] est gardé — le serveur
  /// réécrit les groupes du modèle par id, et un groupe sans id serait
  /// supprimé puis recréé (ledger `MOB-78`).
  factory RideGroupForm.fromTemplateGroup(RideTemplateGroupDto group) =>
      RideGroupForm(
        id: group.id,
        name: group.name,
        time: group.time,
        averageSpeed: group.averageSpeed,
        maxParticipants: group.maxParticipants,
        routeSlug: group.routeSlug,
        leaderId: group.leader?.id,
        practice: practiceOf(group.practice),
      );

  final String? id;
  final String name;

  /// « HH:mm », heure murale du fuseau de la sortie.
  final String? time;

  /// En km/h, l'unité du contrat — l'écran convertit à l'affichage.
  final double? averageSpeed;
  final int? maxParticipants;
  final String? routeSlug;
  final String? leaderId;

  /// Ce que le groupe roule — route, gravel, VTT —, ou rien. Facultative, et
  /// absente de la requête quand elle est nulle : le serveur l'efface alors,
  /// comme `averageSpeed` (ledger `MOB-199`).
  final Practice? practice;

  RideGroupForm copyWith({
    String? name,
    String? Function()? time,
    double? Function()? averageSpeed,
    int? Function()? maxParticipants,
    String? Function()? routeSlug,
    String? Function()? leaderId,
    Practice? Function()? practice,
  }) => RideGroupForm(
    id: id,
    name: name ?? this.name,
    time: time == null ? this.time : time(),
    averageSpeed: averageSpeed == null ? this.averageSpeed : averageSpeed(),
    maxParticipants: maxParticipants == null
        ? this.maxParticipants
        : maxParticipants(),
    routeSlug: routeSlug == null ? this.routeSlug : routeSlug(),
    leaderId: leaderId == null ? this.leaderId : leaderId(),
    practice: practice == null ? this.practice : practice(),
  );

  GroupRequest toRequest() => GroupRequest(
    id: id,
    name: name.trim(),
    time: time,
    averageSpeed: averageSpeed,
    maxParticipants: maxParticipants,
    routeSlug: routeSlug,
    leaderId: leaderId,
    practice: practice?.json,
  );

  /// Le groupe d'un **modèle**. [stored] est le même groupe tel que lu : le
  /// serveur tient un parcours ou un capitaine absent pour **inchangé**, seul
  /// `clearRoute` / `clearLeader` à `true` l'efface (ledger `API-339`) — y
  /// compris celui qu'il dit devenu inutilisable. Sans capitaines dans
  /// l'équipe ([withLeader] faux), aucun des deux champs ne part.
  RideTemplateGroupRequest toTemplateGroupRequest({
    RideTemplateGroupDto? stored,
    bool withLeader = true,
  }) {
    final bool hadRoute =
        stored != null && (stored.routeSlug != null || stored.routeUnavailable);
    final bool hadLeader =
        stored != null && (stored.leader != null || stored.leaderUnavailable);
    return RideTemplateGroupRequest(
      id: id,
      name: name.trim(),
      time: time,
      averageSpeed: averageSpeed,
      maxParticipants: maxParticipants,
      practice: practice?.json,
      routeSlug: routeSlug,
      clearRoute: routeSlug == null && hadRoute ? true : null,
      leaderId: withLeader ? leaderId : null,
      clearLeader: withLeader && leaderId == null && hadLeader ? true : null,
    );
  }

  bool get hasName => name.trim().isNotEmpty;
}

/// Le formulaire d'une sortie — la projection de `RideRequest` que l'éditeur
/// tient, avec ce que le DTO résout en objets et que la requête veut en
/// références (`leaderId`, `startPlaceId`).
///
/// Les dates sont des **heures murales du fuseau de la sortie**, dans la
/// forme du contrat (`EventDateTime`) ; le fuseau lui-même est tenu par
/// l'écran, qui le résout du lieu de départ, sinon du parcours du premier
/// groupe qui en a un, sinon de
/// l'équipe (ledger `API-60`).
@immutable
class RideForm {
  const RideForm({
    required this.name,
    required this.media,
    required this.dateTime,
    required this.status,
    required this.visibility,
    required this.groups,
    this.startPlaceId,
    this.endPlaceId,
    this.publishAt,
    this.tagIds = const <String>[],
    this.templateId,
  });

  /// Le formulaire vide du site (`CreateRidePage`) : dimanche prochain 8 h
  /// dans le fuseau de l'équipe, la visibilité de départ que donne le backend
  /// (`defaultContentVisibility`, docs/LEDGER_*.md MOB-137), brouillon, un
  /// groupe « Groupe 1 ».
  factory RideForm.initial(
    TeamDetailDto team, {
    required String firstGroupName,
    DateTime? now,
  }) => RideForm(
    name: '',
    media: const MediaDto(
      markdown: '',
      assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
    ),
    dateTime: nextWeekdayWallTime(
      kDefaultRideWeekday,
      kDefaultRideHour,
      team.timezone,
      now: now,
    ),
    status: Status.draft,
    visibility: defaultContentVisibilityOf(team),
    groups: <RideGroupForm>[RideGroupForm(name: firstGroupName)],
    // Les lieux par défaut de l'équipe (ledger `API-234`), pour une sortie
    // créée sans modèle : `applyTemplate` les retire.
    startPlaceId: team.defaultStartPlace?.id,
    endPlaceId: team.defaultEndPlace?.id,
  );

  /// La sortie telle qu'elle est, prête à être réécrite : chaque groupe avec
  /// son id et son meneur, les deux lieux, les dates en heure murale de
  /// `ride.timezone` — ce que `rideToRequest` fait au site.
  factory RideForm.fromRide(RideDto ride) => RideForm(
    name: ride.name,
    media: ride.media,
    dateTime: instantToWallTime(ride.dateTime, ride.timezone) ?? ride.dateTime,
    status: Status.fromJson(ride.status),
    visibility: Visibility.fromJson(ride.visibility),
    startPlaceId: ride.startPlace?.id,
    endPlaceId: ride.endPlace?.id,
    publishAt: instantToWallTime(ride.publishAt, ride.timezone),
    groups: <RideGroupForm>[
      for (final RideGroupDto group in ride.groups)
        RideGroupForm.fromDto(group),
    ],
    tagIds: <String>[for (final TagDto tag in ride.tags) tag.id],
  );

  final String name;
  final MediaDto media;

  /// Heure murale du fuseau de la sortie, forme du contrat.
  final String dateTime;
  final Status status;
  final Visibility visibility;
  final List<RideGroupForm> groups;
  final String? startPlaceId;
  final String? endPlaceId;

  /// Heure murale ; seulement lue par le serveur en brouillon.
  final String? publishAt;
  final List<String> tagIds;

  /// Le modèle d'où la sortie part, pour que le serveur avance son numéro.
  final String? templateId;

  RideForm copyWith({
    String? name,
    MediaDto? media,
    String? dateTime,
    Status? status,
    Visibility? visibility,
    List<RideGroupForm>? groups,
    String? Function()? startPlaceId,
    String? Function()? endPlaceId,
    String? Function()? publishAt,
    List<String>? tagIds,
    String? Function()? templateId,
  }) => RideForm(
    name: name ?? this.name,
    media: media ?? this.media,
    dateTime: dateTime ?? this.dateTime,
    status: status ?? this.status,
    visibility: visibility ?? this.visibility,
    groups: groups ?? this.groups,
    startPlaceId: startPlaceId == null ? this.startPlaceId : startPlaceId(),
    endPlaceId: endPlaceId == null ? this.endPlaceId : endPlaceId(),
    publishAt: publishAt == null ? this.publishAt : publishAt(),
    tagIds: tagIds ?? this.tagIds,
    templateId: templateId == null ? this.templateId : templateId(),
  );

  /// Le formulaire repris d'un modèle, comme « Charger un modèle » au site
  /// (`templateForNewRide`) : le nom numéroté « Nom #n » quand le modèle
  /// compte ses sorties (ledger `API-108`), la description, la visibilité, le
  /// statut, les tags, et des groupes **neufs** avec les parcours et
  /// capitaines gardés. La date reste
  /// celle du formulaire. Les lieux sont ceux du modèle : les lieux par défaut
  /// de l'équipe ([teamStartPlaceId], [teamEndPlaceId]) ne valent que pour une
  /// sortie créée sans modèle, et s'effacent ; un lieu choisi à la main reste
  /// quand le modèle n'en porte pas.
  RideForm applyTemplate(
    RideTemplateDto template, {
    String? teamStartPlaceId,
    String? teamEndPlaceId,
  }) => copyWith(
    name: template.nextNumber == null
        ? template.name
        : '${template.name} #${template.nextNumber}',
    media: media.copyWith(markdown: template.markdown),
    status: Status.fromJson(template.status),
    visibility: Visibility.fromJson(template.visibility),
    tagIds: <String>[for (final TagDto tag in template.tags) tag.id],
    groups: <RideGroupForm>[
      for (final RideTemplateGroupDto group in template.groups)
        RideGroupForm.fromTemplate(group),
    ],
    startPlaceId: () =>
        template.startPlace?.id ??
        (startPlaceId == teamStartPlaceId ? null : startPlaceId),
    endPlaceId: () =>
        template.endPlace?.id ??
        (endPlaceId == teamEndPlaceId ? null : endPlaceId),
    templateId: () => template.id,
  );

  /// La requête, groupes sans nom écartés (le site les filtre aussi) ;
  /// [tagIds] part toujours, `[]` compris, qui veut dire « plus aucun ».
  RideRequest toRequest() => RideRequest(
    name: name.trim(),
    media: media,
    dateTime: dateTime,
    status: status.toJson(),
    visibility: visibility.toJson(),
    startPlaceId: startPlaceId,
    endPlaceId: endPlaceId,
    publishAt: status == Status.draft ? publishAt : null,
    groups: <GroupRequest>[
      for (final RideGroupForm group in groups)
        if (group.hasName) group.toRequest(),
    ],
    tagIds: tagIds,
    templateId: templateId,
  );

  // --- Validation : les contraintes de `RideRequest`, lues avant d'envoyer.

  bool get nameValid {
    final int length = name.trim().length;
    return length >= kRideNameMinLength && length <= kRideNameMaxLength;
  }

  bool get markdownValid => media.markdown.length <= kRideMarkdownMaxLength;

  bool get dateTimeValid => parseWallTime(dateTime) != null;

  bool get groupsValid =>
      groups.every(
        (RideGroupForm g) =>
            g.name.trim().length <= kRideGroupNameMaxLength &&
            (g.averageSpeed == null || g.averageSpeed! > 0) &&
            (g.maxParticipants == null || g.maxParticipants! > 0),
      ) &&
      groups.any((RideGroupForm g) => g.hasName);

  bool get tagsValid => tagIds.length <= kRideMaxTags;

  /// Les groupes dont l'heure murale précède celle de la sortie, `null` s'il n'y
  /// en a pas : en avance jusqu'à 12 h, le lendemain au-delà.
  EarlyGroups? get earlyGroups {
    if (parseWallTime(dateTime) == null || dateTime.length < 16) return null;
    final String rideTime = dateTime.substring(11, 16);
    final List<({int index, String time})> early =
        <({int index, String time})>[];
    final List<({int index, String time})> nextDay =
        <({int index, String time})>[];
    final List<int> following = <int>[];
    for (int i = 0; i < groups.length; i++) {
      final String? time = groups[i].time;
      if (time == null || time.length < 5) {
        following.add(i);
      } else if (time.substring(0, 5).compareTo(rideTime) < 0) {
        final String hhmm = time.substring(0, 5);
        final bool tomorrow =
            _minutesOf(rideTime) - _minutesOf(hhmm) > _kMaxEarlyGapMinutes;
        (tomorrow ? nextDay : early).add((index: i, time: hhmm));
      }
    }
    if (early.isEmpty && nextDay.isEmpty) return null;
    early.sort((a, b) => a.time.compareTo(b.time));
    nextDay.sort((a, b) => a.time.compareTo(b.time));
    return EarlyGroups(
      early: early,
      nextDay: nextDay,
      following: following,
      rideTime: rideTime,
    );
  }

  /// En brouillon, une publication programmée doit être à venir — comparée
  /// dans le fuseau de la sortie [zone], pas celui du lecteur.
  bool publishAtValid(String zone, {DateTime? now}) {
    if (status != Status.draft || publishAt == null) return true;
    final DateTime? wall = parseWallTime(publishAt);
    if (wall == null) return false;
    final DateTime nowWall = AppFormatters.toZoneTime(
      (now ?? DateTime.now()).toUtc(),
      zone,
    );
    return wall.isAfter(nowWall);
  }

  bool isValid(String zone, {DateTime? now}) =>
      nameValid &&
      markdownValid &&
      dateTimeValid &&
      groupsValid &&
      tagsValid &&
      publishAtValid(zone, now: now);
}
