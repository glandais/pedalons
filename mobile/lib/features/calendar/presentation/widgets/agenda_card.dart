import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/zone_mention_line.dart';
import '../../../../keys.dart';
import '../../../rides/presentation/widgets/ride_display_stats.dart';
import '../../../rides/presentation/widgets/ride_meta_line.dart';
import '../../../teams/domain/publication_timing.dart';

/// La couleur d'un événement de calendrier.
///
/// **Une seule couleur de voyage, étapes comprises** : le code partagé avec le
/// site (`contracts/brand-colors.yaml`, ledger `BRAND-13`). Le vert reste
/// réservé au marqueur de départ cartographique.
Color calendarEventColor(PdlColors c, String type) =>
    CalendarEventType.fromJson(type).tone(c).fill;

/// L'état d'un événement, un seul, dans l'ordre des cartes (règle R1, KIT §9) :
/// Annulé, Brouillon, En cours, Terminée — rien dans le cas ordinaire. Même
/// règle que `eventState` au site (`utils/cardState.ts`, ledger `MOB-277`).
///
/// Sans `end`, c'est le `finished` du serveur qui dit la fin ; « En cours » ne
/// se devine pas. [now] ne sert qu'aux tests.
PdlBadge? calendarEventStateBadge(
  PdlColors c,
  CalendarEventDto event, {
  Key? draftKey,
  DateTime? now,
}) {
  if (event.status == 'CANCELLED') {
    return PdlBadge(
      label: 'calendar.cancelled'.tr(),
      icon: PdlIcons.cancelled,
      tone: Status.cancelled.tone(c),
    );
  }
  if (event.status == 'DRAFT') {
    return PdlBadge(
      key: draftKey,
      label: 'status.draft'.tr(),
      tone: Status.draft.tone(c),
    );
  }
  final String? end = event.end;
  final PublicationPhase phase = end == null
      ? (event.finished ? PublicationPhase.finished : PublicationPhase.upcoming)
      : publicationPhase(
          start: event.start,
          end: end,
          status: event.status,
          now: now,
        );
  return switch (phase) {
    PublicationPhase.upcoming => null,
    PublicationPhase.underWay => PdlBadge(
      label: 'teams.agenda.underWay'.tr(),
      tone: PdlDerivedTones.underWay(c),
      dot: true,
    ),
    PublicationPhase.finished => PdlBadge(
      label: (event.type == 'TRIP' ? 'trips.finished' : 'rides.finished').tr(),
      tone: PdlDerivedTones.done(c),
    ),
  };
}

IconData calendarEventIcon(String type) => switch (type) {
  'RIDE' => PdlIcons.ride,
  'TRIP' || 'TRIP_STAGE' => PdlIcons.trip,
  _ => PdlIcons.date,
};

/// Où mène un événement de calendrier : la sortie, le voyage, ou l'étape de son
/// voyage.
///
/// `null` pour un type inconnu, ou une étape sans `tripSlug` — la ligne n'est
/// alors pas tapable plutôt que de pousser une route qui n'existe pas. Partagé
/// par l'agenda du calendrier et « Cette semaine » de l'accueil.
VoidCallback? calendarEventTap(BuildContext context, CalendarEventDto event) {
  switch (event.type) {
    case 'RIDE':
      return () => context.push(Paths.ride(event.teamSlug, event.entitySlug));
    case 'TRIP':
      return () => context.push(Paths.trip(event.teamSlug, event.entitySlug));
    case 'TRIP_STAGE':
      final String? tripSlug = event.tripSlug;
      if (tripSlug == null) return null;
      return () =>
          context.push(Paths.stage(event.teamSlug, tripSlug, event.entitySlug));
    default:
      return null;
  }
}

/// L'en-tête d'un jour de l'agenda (ledger `MOB-115`) : « Aujourd'hui ·
/// samedi 12 avril », « Demain · dimanche 13 avril », « lundi 14 avril » —
/// le jour de semaine toujours, le relatif seulement pour aujourd'hui et
/// demain (BRANDING §8.3).
///
/// [day] est un jour **du lecteur** — la grille et le regroupement le sont —,
/// comparé à [now] (maintenant, dans le fuseau du lecteur, par défaut).
String calendarDayLabel(DateTime day, {DateTime? now}) {
  final DateTime today = now ?? AppFormatters.displayNow();
  final int gap = DateTime.utc(
    day.year,
    day.month,
    day.day,
  ).difference(DateTime.utc(today.year, today.month, today.day)).inDays;
  final String date = AppFormatters.formatFullDate(day);
  return switch (gap) {
    0 => '${AppFormatters.today} · $date',
    1 => '${AppFormatters.tomorrow} · $date',
    _ => date,
  };
}

/// Une ligne d'agenda — la carte de ~92 px de l'écran 22.
///
/// **Elle ne déclenche aucun appel.** Tout ce qu'elle rend — le lieu, la
/// distance, le D+, le groupe rejoint, le statut — vient de l'unique
/// `GET /api/calendar/events` du mois. C'est le gain principal de l'écran, et
/// il se perd à la première lecture qui rappellerait l'API depuis ici.
class AgendaCard extends ConsumerWidget {
  const AgendaCard({super.key, required this.event});

  final CalendarEventDto event;

  /// L'heure de l'événement dans le fuseau de son entité — un rendez-vous
  /// (docs/LEDGER_*.md API-60). La grille et le regroupement par jour, eux,
  /// restent au fuseau du lecteur (`CalendarMonth.dayOf`), sauf la date
  /// d'une journée entière, qui reste celle de son fuseau.
  DateTime get _start =>
      AppFormatters.toZoneTime(DateTime.parse(event.start), event.timezone);

  /// Dit par le serveur (`docs/LEDGER_*.md API-16`) : fin de l'événement, ou
  /// son début quand il n'a pas de fin.
  bool get _isPast => event.finished;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final Color accent = calendarEventColor(c, event.type);

    // La première ligne de toutes les cartes de sortie, celle des 7 prochains
    // jours (règle R11, KIT §9) : « 09:30 · Vélo Club des Monts · Groupe B ». L'heure
    // en tête et en gras (ledger `MOB-115`, BRANDING §7.8), jamais tronquée ;
    // le groupe rejoint seulement quand la personne est inscrite, en
    // « Groupe B » (`groupLabel`) ; c'est l'équipe qui cède.
    // Un voyage dit ses jours à la place (« ven. 16 → dim. 18 oct. », comme sa
    // carte) : il ne figure qu'une fois à l'agenda (docs/LEDGER_*.md API-18).
    final String? time = event.type == 'TRIP'
        ? tripDaySpan(
            event.start,
            event.end ?? event.start,
            timezone: event.timezone,
          )
        : event.allDay
        ? null
        : AppFormatters.formatTime(_start);
    // Le lieu sur sa propre ligne, nom seul : derrière l'équipe, c'était lui
    // que l'ellipse mangeait (« Place de la Mai… »).
    final String? place =
        event.startPlaceName == null || event.startPlaceName!.trim().isEmpty
        ? null
        : event.startPlaceName!.trim();

    // La distance et le D+ que le serveur donne pour la personne qui lit
    // (règle R3, KIT §9, docs/LEDGER_*.md API-178) ; pour une étape, ceux de
    // son parcours, pour un voyage la somme de ses étapes.
    final List<PdlStat> stats = rideDisplayStats(
      distance: event.displayDistance,
      elevationGain: event.displayElevationGain,
      units: units,
    );

    final Widget card = PdlCard(
      key: keys.calendar.agendaCard(event.entitySlug),
      padding: PdlCardPadding.none,
      onTap: calendarEventTap(context, event),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            // Le filet porte la couleur du type : c'est lui qui relie la carte
            // au point de la grille, et à la légende.
            Container(width: 4, color: accent),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(PdlSpacing.cardTight),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Row(
                      children: <Widget>[
                        Icon(
                          calendarEventIcon(event.type),
                          size: 16,
                          color: accent,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            event.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: t.cardTitle.copyWith(color: c.text),
                          ),
                        ),
                        Icon(
                          PdlIcons.chevronRight,
                          size: 18,
                          color: c.textDimmed,
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    RideMetaLine(
                      key: keys.calendar.agendaMeta(event.entitySlug),
                      time: time,
                      timeStyle: t.sub.copyWith(
                        fontWeight: FontWeight.w700,
                        color: c.text,
                      ),
                      teamName: event.teamName,
                      groupName: event.groupName,
                      style: t.sub,
                    ),
                    if (!event.allDay)
                      ?ZoneMentionLine.maybe(event.start, event.timezone),
                    if (place != null)
                      Text(
                        place,
                        key: keys.calendar.agendaPlace(event.entitySlug),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: t.sub,
                      ),
                    if (stats.isNotEmpty) ...<Widget>[
                      const SizedBox(height: 6),
                      PdlStatRow(stats: stats),
                    ],
                    if (_badges(c).isNotEmpty) ...<Widget>[
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: PdlSpacing.badgeGap,
                        runSpacing: PdlSpacing.badgeGap,
                        children: _badges(c),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );

    // Le passé s'efface sans disparaître : un mois se lit d'un bloc, et une
    // sortie d'avant-hier reste une information.
    return _isPast ? Opacity(opacity: 0.55, child: card) : card;
  }

  /// Dans l'ordre des cartes (règle R1, KIT §9) : un état, « En cours » et
  /// « Terminée » compris comme au site (ledger `MOB-277`), puis J'y vais. Pas
  /// de type : la boîte et l'icône le disent.
  List<Widget> _badges(PdlColors c) => <Widget>[
    // Oublié par la maquette, ajouté depuis `CalendarEventDto.status` (§3.2) :
    // une sortie annulée qui se rend comme les autres est un rendez-vous
    // manqué.
    ?calendarEventStateBadge(
      c,
      event,
      draftKey: keys.calendar.agendaDraftBadge(event.entitySlug),
    ),
    if (event.registered)
      PdlBadge(
        key: keys.calendar.agendaRegisteredBadge(event.entitySlug),
        // « J'y vais », sans le groupe : la première ligne le dit (règle
        // R11, KIT §9).
        label: 'rides.registered'.tr(),
        icon: PdlIcons.check,
        tone: PdlDerivedTones.registered(c),
      ),
  ];
}
