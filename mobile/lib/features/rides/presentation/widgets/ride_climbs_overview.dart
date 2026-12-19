import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../../routes/domain/route_climbs.dart';
import '../../../routes/presentation/widgets/route_climbs_section.dart';
import '../../domain/group_title.dart';
import '../../domain/ride_climb_columns.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_group_selection_provider.dart';
import 'map_track_palette.dart';

/// « Cols et montées » de la vue « Tous » d'une sortie à plusieurs groupes
/// (ledger `MOB-266`, plan 2026-12-16-montees-sorties-voyages §3) : une
/// section par parcours, dans l'ordre du premier groupe qui le roule, chacune
/// avec l'en-tête de son parcours — la couleur de son tracé sur la carte, ses
/// groupes, son nom, ses chiffres — puis la liste de ses montées.
///
/// Un col commun à deux parcours apparaît dans chaque section : aucun
/// rapprochement. Une section sans parcours le dit (« Pas de parcours »), une
/// sans montée aussi. Rien tant qu'aucune montée n'est connue : les
/// géométries se chargent avec la carte, et la section n'a pas à clignoter.
///
/// Toucher une ligne appelle [onOpen] avec le groupe à ouvrir — celui de la
/// personne s'il roule ce parcours, sinon le premier — et le numéro de la
/// montée sur **ce** parcours. Aucun nom de membre : les noms de groupes
/// seulement.
class RideClimbsOverview extends ConsumerWidget {
  const RideClimbsOverview({
    super.key,
    required this.rideKey,
    required this.ride,
    required this.onOpen,
  });

  final RideKey rideKey;
  final RideDto ride;

  /// Le groupe dont ouvrir la vue, et la montée n°n (à partir de 1) de son
  /// parcours.
  final void Function(RideGroupDto group, int number) onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final List<RideClimbColumn> columns = rideClimbColumns(ride);
    final Map<String, RouteDetailDto> geometries = <String, RouteDetailDto>{
      for (final RideClimbColumn c in columns)
        if (c.routeSlug != null)
          if (ref
                  .watch(
                    rideRouteGeometryProvider(
                      RouteRef(
                        teamSlug: ride.team.slug,
                        rideSlug: rideKey.rideSlug,
                        routeSlug: c.routeSlug!,
                      ),
                    ),
                  )
                  .value
              case final RouteDetailDto route)
            c.routeSlug!: route,
    };
    if (!rideHasClimbs(columns, geometries)) return const SizedBox.shrink();

    final MapPalette palette = watchMapTrackPalette(context, ref);
    return DetailSection(
      key: keys.ride.climbsOverview,
      title: 'rides.climbs.title'.tr(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(
            'rides.climbs.byRouteHint'.tr(),
            style: context.pdlText.sub.copyWith(color: context.pdl.textDimmed),
          ),
          // Un parcours dont la géométrie n'est pas encore là n'a pas de
          // colonne : « Aucune montée » serait faux.
          for (final RideClimbColumn column in columns)
            if (column.routeSlug == null ||
                geometries.containsKey(column.routeSlug)) ...<Widget>[
              const SizedBox(height: PdlSpacing.section),
              _Column(
                ride: ride,
                column: column,
                route: column.routeSlug == null
                    ? null
                    : geometries[column.routeSlug],
                palette: palette,
                onOpen: (int n) => onOpen(rideClimbTarget(column, ride), n),
              ),
            ],
        ],
      ),
    );
  }
}

class _Column extends ConsumerWidget {
  const _Column({
    required this.ride,
    required this.column,
    required this.route,
    required this.palette,
    required this.onOpen,
  });

  final RideDto ride;
  final RideClimbColumn column;
  final RouteDetailDto? route;
  final MapPalette palette;
  final ValueChanged<int> onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final String? slug = column.routeSlug;
    final RouteDetailDto? r = route;
    final String id = slug ?? column.groups.first.id;
    final List<RouteClimbRef> climbs = r == null
        ? const <RouteClimbRef>[]
        : routeClimbRefs(r.tracks);
    final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(
      column.colorIndex,
    );
    final String names = column.groups
        .map((RideGroupDto g) => groupLabel(g.name))
        .join(' · ');

    return Column(
      key: keys.ride.climbsColumn(id),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            if (slug != null) ...<Widget>[
              PdlColorTrack(
                color: stroke.color,
                dashed: stroke.dashed,
                casing: palette.casing,
              ),
              const SizedBox(width: PdlSpacing.chipGap),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text(names, style: t.cardTitle),
                  if (r != null)
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: PdlButton(
                        label: r.name,
                        variant: PdlButtonVariant.text,
                        size: PdlButtonSize.sm,
                        onPressed: () =>
                            context.push(Paths.route(ride.team.slug, r.slug)),
                      ),
                    ),
                  if (r != null)
                    Text(
                      <String>[
                        AppFormatters.formatDistance(r.distance, units),
                        AppFormatters.formatElevationGain(
                          r.elevationGain,
                          units,
                        ),
                        if (climbs.isNotEmpty)
                          'routes.climbCount'.plural(climbs.length),
                      ].join(' · '),
                      style: t.sub.copyWith(color: c.textDimmed),
                    ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        if (slug == null)
          Text(
            'rides.climbs.noRoute'.tr(),
            style: t.sub.copyWith(color: c.textDimmed),
          )
        else if (climbs.isEmpty)
          Text(
            'rides.climbs.none'.tr(),
            style: t.sub.copyWith(color: c.textDimmed),
          )
        else
          RouteClimbsSection(
            refs: climbs,
            showHeader: false,
            rowKey: (int n) => keys.ride.climbsRow(slug, n),
            onOpenClimb: onOpen,
          ),
      ],
    );
  }
}
