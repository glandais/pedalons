import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/utils/directions.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/day_box.dart';
import '../../../../core/widgets/zone_mention_line.dart';
import '../../../../keys.dart';
import '../../../places/presentation/widgets/place_notes_button.dart';
import '../../domain/group_start.dart';
import '../../domain/group_title.dart';

/// Le bloc de départ d'une sortie ou d'un de ses groupes (BRANDING §7.8,
/// ledgers `BRAND-8`, `MOB-113`), juste sous l'identité.
///
/// * **Sortie** ([group] nul) — une sortie sans groupe, ou une sortie à
///   plusieurs groupes quand la personne n'est inscrite nulle part : l'heure
///   du **premier départ** (`rideFirstDeparture`, ledger `WEB-404`).
/// * **Groupe** — la page d'un groupe, le détail d'une sortie solo
///   (SYNTHESE §6.1 : une seule heure sur l'écran, celle du groupe) et celui
///   d'une sortie à plusieurs groupes quand la personne est inscrite (ledger
///   `MOB-134`, lot 8, KIT §8) : l'heure **du groupe** et son arrivée estimée
///   ([arrival], `rideGroupArrivalLine`) quand il y en a une. Avec
///   [firstDeparture], et seulement quand le groupe ne part pas au premier
///   départ, la ligne « **Groupe B** · premier départ 09:00 » suit.
///
/// La mention de fuseau porte sur l'heure affichée.
class RideDepartureBlock extends StatelessWidget {
  const RideDepartureBlock({
    super.key,
    required this.ride,
    this.group,
    this.arrival,
    this.trailing,
    this.trailingBelow = false,
    this.places = const <Widget>[],
    this.footnote,
    this.firstDeparture = false,
    this.now,
  });

  final RideDto ride;

  /// Le groupe de la page ; nul sur le détail de la sortie.
  final RideGroupDto? group;

  /// « Arrivée estimée 13:10 », déjà formatée, pour un groupe.
  final String? arrival;

  /// À droite de l'heure : le contrôle d'inscription
  /// (`RideRegistrationControl`, ledger `MOB-134`).
  final Widget? trailing;

  /// Voir [PdlDepartureBlock.trailingBelow].
  final bool trailingBelow;

  /// Les lieux de départ et d'arrivée, sous l'heure ([ridePlaceLinks]).
  final List<Widget> places;

  /// Une note atténuée au pied du bloc : « Sortie sans groupe, inscription
  /// impossible » (KIT §8, maquette `sortie-sans-groupe-mobile-cible`).
  final String? footnote;

  /// Sous l'heure de [group], « Groupe B · premier départ 09:00 » quand il
  /// part après le premier départ de la sortie — le détail d'une sortie à plusieurs groupes.
  final bool firstDeparture;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final String zone = ride.timezone;
    final RideGroupDto? group = this.group;
    final String rideStart = rideFirstDeparture(
      ride.dateTime,
      rideGroupStarts(ride.groups, ride.groupSummaries),
    );
    final String iso = group?.startAt ?? rideStart;
    final DateTime? instant = DateTime.tryParse(iso);
    if (instant == null) return const SizedBox.shrink();
    final DateTime wall = AppFormatters.toZoneTime(instant, zone);

    final String time = AppFormatters.formatTime(wall);
    final String headline = 'rides.departureBlock.departs'.tr(
      namedArgs: <String, String>{'time': time},
    );
    final String? relative = AppFormatters.formatDepartureRelative(
      instant,
      zone,
      now: now,
    );
    final String date = AppFormatters.formatDepartureDate(
      instant,
      zone,
      now: now,
    );

    // La boîte du jour dit déjà la date, l'année comprise hors de l'année en
    // cours (BRANDING §7.8) : la ligne atténuée ne la répète pas. Le lecteur
    // d'écran, lui, la lit, la boîte étant muette.
    final List<String> details = <String>[?arrival];
    String? groupLine;
    String? groupLineDetail;
    if (group != null &&
        firstDeparture &&
        groupLeavesAtOwnTime(group.startAt, rideStart)) {
      final String title = groupLabel(group.name);
      final String line = 'rides.departureBlock.groupFirstDeparture'.tr(
        namedArgs: <String, String>{
          'group': title,
          'time': formatGroupStart(rideStart, zone),
        },
      );
      // Le nom du groupe en 600, la suite atténuée (maquette
      // `sortie-groupes-heures-differentes-mobile-cible`).
      if (line.startsWith(title)) {
        groupLine = title;
        groupLineDetail = line.substring(title.length);
      } else {
        groupLine = line;
      }
    }

    final String? mention = AppFormatters.formatZoneMention(instant, zone);
    final String semanticLabel = <String>[
      headline,
      ?relative,
      date,
      ...details,
      ?mention,
      if (groupLine != null) '$groupLine${groupLineDetail ?? ''}',
    ].join(', ');

    return PdlDepartureBlock(
      dayBox: dayBoxFor(wall, now: now),
      headline: headline,
      relativeLabel: relative,
      details: details,
      zoneMention: mention == null
          ? null
          : ZoneMentionLine(instant: instant, zone: zone),
      groupLine: groupLine,
      groupLineDetail: groupLineDetail,
      semanticLabel: semanticLabel,
      trailing: trailing,
      trailingBelow: trailingBelow,
      places: places,
      footnote: footnote,
    );
  }
}

/// Les lieux de départ (drapeau vert) et d'arrivée (drapeau rouge, s'il y en
/// a un) d'une sortie, en liens d'itinéraire (ledger `MOB-134`, KIT §8 :
/// « liens noirs soulignés qui ouvrent l'itinéraire »). Un lieu sans
/// coordonnées ni adresse reste un texte simple.
List<Widget> ridePlaceLinks(BuildContext context, RideDto ride) {
  Widget row(PlaceDetailDto place, PdlPlaceKind kind, Key key) {
    final bool opens = placeDirectionsUri(place) != null;
    return PdlPlaceRow.link(
      key: key,
      kind: kind,
      name: place.name,
      semanticLabel: 'common.directionsTo'.tr(
        namedArgs: <String, String>{'place': place.name},
      ),
      onTap: opens ? () => openPlaceDirections(context, place) : null,
      trailing: PlaceNotesButton(
        teamSlug: ride.team.slug,
        placeId: place.id,
        placeName: place.name,
        kind: kind,
        enabled: ride.permissions.canEdit,
      ),
    );
  }

  return <Widget>[
    if (ride.startPlace case final PlaceDetailDto start)
      row(start, PdlPlaceKind.start, keys.ride.startPlaceLink),
    if (ride.endPlace case final PlaceDetailDto end)
      row(end, PdlPlaceKind.end, keys.ride.endPlaceLink),
  ];
}
