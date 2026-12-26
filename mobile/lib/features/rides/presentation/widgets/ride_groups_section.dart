import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../../auth/domain/auth_state.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../domain/group_start.dart';
import '../../domain/ride_group_action.dart';
import '../../domain/ride_route_layers.dart';
import '../../domain/ride_route_pending.dart';
import '../../domain/ride_weather_display.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_registration_controller.dart';
import 'map_track_palette.dart';
import 'registration_failure_banner.dart';
import 'ride_group_card.dart';
import 'ride_registration_control.dart';

/// Combien de groupes sont montrés avant le repli.
///
/// La maquette en montre quatre puis « Voir les N autres groupes » : dix
/// groupes de quatre lignes pleines font plus de trois écrans, et le lecteur
/// perd la carte et le profil qui les surplombent.
const int _kCollapsedGroupCount = 4;

/// La section « Groupes » d'une sortie à plusieurs groupes (ledger
/// `MOB-134`, lot 8, KIT §8, maquettes `sortie-groupes-meme-heure-mobile-cible`,
/// `sortie-groupes-heures-differentes-mobile-cible`) : le titre et son compte
/// (« 3 groupes »), le bandeau d'échec, **ma** carte en tête, « Autres
/// groupes », les autres cartes, « Voir les N autres groupes », puis « Voir
/// les 31 personnes inscrites » ([onShowRideParticipants]).
///
/// C'est ici que se joue l'inscription : chaque carte porte son contrôle,
/// jugé sur le départ de **son** groupe (`rideRegistrationControlAction`,
/// ledger `API-170`) — un groupe plus tardif reste joignable quand le premier
/// est parti. Inscrite ailleurs, une carte ouverte offre « Changer pour A »,
/// un seul appel (`switchGroup`, ledger `API-171`) ; la sienne, « Quitter le
/// groupe » en pied de carte et le bouton « GPS ». Aucune confirmation.
class RideGroupsSection extends ConsumerStatefulWidget {
  const RideGroupsSection({
    super.key,
    required this.rideKey,
    required this.ride,
    required this.selectedRouteSlug,
    required this.onSelect,
    this.weather,
    this.onOpenGroup,
    this.onShowParticipants,
    this.onShowRideParticipants,
    this.onViewTeam,
    this.headerKey,
    this.now,
  });

  final RideKey rideKey;
  final RideDto ride;

  /// Le parcours sélectionné de l'écran : toutes les cartes des groupes qui le
  /// roulent s'allument, pas seulement celle du groupe courant. `null`, ou un
  /// parcours que personne ne roule (le principal), n'allume aucune carte.
  final String? selectedRouteSlug;
  final ValueChanged<String> onSelect;

  /// La prévision de la sortie, lue par l'écran (`null` : pas demandée, ou
  /// pas encore là) : le leg de chaque groupe donne sa ligne météo.
  final RideWeatherDto? weather;

  /// Ouvre la page du groupe (ledger `MOB-67`) : toute la carte y mène. Sans
  /// lui, un appui ne fait que sélectionner le groupe.
  final ValueChanged<RideGroupDto>? onOpenGroup;

  /// Les visages d'une carte : la feuille des personnes de ce groupe.
  final ValueChanged<RideGroupDto>? onShowParticipants;

  /// « Voir les 31 personnes inscrites », sous les cartes : la feuille des
  /// personnes de toute la sortie. `null` : pas de lien (qui ne voit pas les
  /// noms n'a que les comptes).
  final VoidCallback? onShowRideParticipants;
  final VoidCallback? onViewTeam;

  /// Sur le titre « Groupes » : « Choisir un groupe » y porte le focus
  /// d'accessibilité (ledger `MOB-309`).
  final Key? headerKey;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  @override
  ConsumerState<RideGroupsSection> createState() => RideGroupsSectionState();
}

class RideGroupsSectionState extends ConsumerState<RideGroupsSection> {
  bool _expanded = false;

  /// Les cartes dans leur ordre : le groupe où l'on est inscrit en tête.
  List<RideGroupDto> get _ordered {
    final RideDto ride = widget.ride;
    final RideGroupDto? registered = ride.groups
        .where((RideGroupDto g) => g.id == ride.registeredGroupId)
        .firstOrNull;
    return <RideGroupDto>[
      ?registered,
      ...ride.groups.where((RideGroupDto g) => g != registered),
    ];
  }

  /// Déplie les autres groupes quand aucune carte montrée n'offre
  /// « Rejoindre » (ledger `MOB-309`).
  void expandIfNoJoinShown() {
    if (_expanded) return;
    final bool joinShown = _ordered
        .take(_kCollapsedGroupCount)
        .any(
          (RideGroupDto g) =>
              rideGroupCardAction(
                ride: widget.ride,
                group: g,
                canRegister: widget.ride.permissions.canRegister ?? false,
                now: widget.now,
              ) ==
              RideGroupAction.join,
        );
    if (!joinShown) setState(() => _expanded = true);
  }

  @override
  Widget build(BuildContext context) {
    final RideDto ride = widget.ride;
    // Le groupe où l'on est inscrit passe en tête, détaché des autres.
    final List<RideGroupDto> groups = _ordered;
    final RideGroupDto? registered = ride.registeredGroupId == null
        ? null
        : groups
              .where((RideGroupDto g) => g.id == ride.registeredGroupId)
              .firstOrNull;

    final RideRegistrationState registration = ref.watch(
      rideRegistrationProvider(widget.rideKey),
    );
    final RideRegistrationController controller = ref.read(
      rideRegistrationProvider(widget.rideKey).notifier,
    );
    final String? currentUserId = ref.watch(
      authProvider.select((AuthState s) => s.user?.id),
    );
    final UnitSystem units = ref.watch(unitSystemProvider);
    final RideWeatherDto? weather = widget.weather;
    final bool showDeparture = someGroupLeavesAtOwnTime(
      ride.groups.map((RideGroupDto g) => g.startAt),
      rideFirstDeparture(
        ride.dateTime,
        rideGroupStarts(ride.groups, ride.groupSummaries),
      ),
    );

    final List<RideGroupDto> shown = _expanded
        ? groups
        : groups.take(_kCollapsedGroupCount).toList();
    final int hidden = groups.length - shown.length;
    // L'échec se dit dans la carte du groupe concerné (règle R6, KIT §9) ;
    // en tête de section seulement si cette carte est repliée.
    final RegistrationFailure? failure = registration.failure;
    final bool failureInCard =
        failure != null &&
        shown.any((RideGroupDto g) => g.id == failure.groupId);
    final int people = ride.participantCount;

    return DetailSection(
      key: keys.ride.groupsSection,
      headerKey: widget.headerKey,
      title: 'rides.groups'.tr(),
      count: 'rides.groupCount'.plural(groups.length),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (failure != null && !failureInCard) ...<Widget>[
            registrationFailureBanner(
              failure,
              controller,
              onViewTeam: widget.onViewTeam,
            ),
            const SizedBox(height: PdlSpacing.feedGap),
          ],
          for (final (int i, RideGroupDto group) in shown.indexed) ...<Widget>[
            if (registered != null && i == 1) ...<Widget>[
              const SizedBox(height: PdlSpacing.feedGap),
              Text('rides.otherGroupsLabel'.tr(), style: context.pdlText.count),
              const SizedBox(height: PdlSpacing.feedGap),
            ],
            _groupCard(
              group: group,
              ride: ride,
              registration: registration,
              controller: controller,
              currentUserId: currentUserId,
              units: units,
              showDeparture: showDeparture,
              weatherLeg: weather == null
                  ? null
                  : weatherLegOfGroup(weather.legs, group.id),
            ),
            const SizedBox(height: PdlSpacing.feedGap),
          ],
          if (hidden > 0)
            PdlButton(
              label: 'rides.otherGroups'.plural(hidden),
              variant: PdlButtonVariant.outline,
              fullWidth: true,
              onPressed: () => setState(() => _expanded = true),
            ),
          if (widget.onShowRideParticipants != null && people > 0)
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: PdlButton(
                key: keys.ride.participantsButton,
                label: 'rides.groupPage.viewParticipantsCount'.plural(people),
                variant: PdlButtonVariant.text,
                size: PdlButtonSize.sm,
                icon: PdlIcons.chevronRight,
                onPressed: widget.onShowRideParticipants,
              ),
            ),
        ],
      ),
    );
  }

  Widget _groupCard({
    required RideGroupDto group,
    required RideDto ride,
    required RideRegistrationState registration,
    required RideRegistrationController controller,
    required String? currentUserId,
    required UnitSystem units,
    required bool showDeparture,
    required WeatherLegDto? weatherLeg,
  }) {
    final String? routeSlug = group.routeSlug;
    // Jusqu'à la fin de la sortie — son arrivée estimée, pas son départ —,
    // « Quitter le groupe » reste sur la carte de son groupe (règle R6,
    // KIT §9) ; une fois la sortie terminée, plus rien. Le badge « J'y vais »
    // reste. « GPS » est dans l'en-tête de la sortie (docs/LEDGER_*.md
    // MOB-184).
    final RideGroupAction action = rideGroupCardAction(
      ride: ride,
      group: group,
      canRegister: ride.permissions.canRegister ?? false,
      now: widget.now,
    );
    final RegistrationFailure? failure = registration.failure;
    final MapPalette palette = watchMapTrackPalette(context, ref);
    final int? trackIndex = groupTrackColorIndex(ride, group);
    final ({Color color, bool dashed})? trackStroke = trackIndex == null
        ? null
        : palette.multiTrackStroke(trackIndex);
    return RideGroupCard(
      key: keys.ride.group(group.id),
      group: group,
      rideDateTime: rideFirstDeparture(
        ride.dateTime,
        rideGroupStarts(ride.groups, ride.groupSummaries),
      ),
      timezone: ride.timezone,
      showDeparture: showDeparture,
      // Chaque groupe jugé sur son départ, et l'appartenance inconnue ne
      // propose rien — les règles du contrôle de la page d'un groupe.
      action: action,
      // La couleur de son parcours : les groupes qui le partagent portent la
      // même, celle de leur trace commune ; aucune sans parcours.
      trackColor: trackStroke?.color,
      trackDashed: trackStroke?.dashed ?? false,
      trackCasing: palette.casing,
      units: units,
      routePending: groupRoutePending(ride, group),
      selected: routeSlug != null && routeSlug == widget.selectedRouteSlug,
      pending: registration.pendingGroupId == group.id,
      currentUserId: currentUserId,
      weatherLeg: weatherLeg,
      onTap: widget.onOpenGroup == null
          ? () => widget.onSelect(group.id)
          : () => widget.onOpenGroup!(group),
      onJoin: () => controller.join(group.id),
      onSwitch: () => controller.switchGroup(group.id),
      onLeave: () => controller.leave(group.id),
      onShowParticipants: widget.onShowParticipants == null
          ? null
          : () => widget.onShowParticipants!(group),
      failure: failure != null && failure.groupId == group.id
          ? registrationFailureNotice(
              failure,
              controller,
              onViewTeam: widget.onViewTeam,
            )
          : null,
    );
  }
}
