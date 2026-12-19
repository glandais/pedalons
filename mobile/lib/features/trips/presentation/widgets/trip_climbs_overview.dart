import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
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
import '../../../rides/presentation/widgets/map_track_palette.dart';
import '../../../routes/domain/route_climbs.dart';
import '../../../routes/presentation/widgets/route_climbs_section.dart';
import '../../domain/trip_climbs.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_tracks_provider.dart';

/// « Cols et montées du voyage » sur « Tous » (ledger `MOB-266`, plan
/// 2026-12-16-montees-sorties-voyages §3) : un résumé, puis une carte par
/// étape — la pastille de sa couleur sur la carte d'ensemble, son nom, ses
/// chiffres — avec la liste de ses montées. Toucher une montée appelle
/// [TripClimbsOverview.onOpen] : la page ouvre la vue de l'étape sur place,
/// puis la feuille de la montée (ledger `MOB-261`) — pas une seconde page du
/// même voyage.
///
/// Posée à partir de deux étapes et d'une montée au moins : un voyage d'une
/// étape n'a pas de section, la page de l'étape a tout. Pas de profil
/// enchaîné, et la carte du voyage n'a pas de couche de montées.
class TripClimbsOverview extends ConsumerWidget {
  const TripClimbsOverview({
    super.key,
    required this.tripKey,
    required this.trip,
    required this.onOpen,
  });

  final TripKey tripKey;
  final TripDto trip;

  /// Une montée touchée : son étape et son numéro (à partir de 1).
  final void Function(TripStageDto stage, int number) onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final List<TripStageDto> stages = trip.orderedStages;
    if (stages.length < 2) return const SizedBox.shrink();
    final Map<String, RouteDetailDto> geometries = ref
        .watch(tripTracksProvider(tripKey))
        .geometries;
    final ({int climbs, int named, double gain}) summary = tripClimbSummary(
      stages,
      geometries,
    );
    if (summary.climbs == 0) return const SizedBox.shrink();

    final PdlColors c = context.pdl;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final MapPalette palette = watchMapTrackPalette(context, ref);
    final Map<String, int> paletteIndexes = trip.stagePaletteIndexes;
    return DetailSection(
      key: keys.trip.climbsOverview,
      title: 'trips.climbs.title'.tr(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(
            <String>[
              'routes.climbCount'.plural(summary.climbs),
              if (summary.named > 0)
                'trips.climbs.namedCount'.plural(summary.named),
              'trips.climbs.gain'.tr(
                namedArgs: <String, String>{
                  'gain': AppFormatters.formatElevation(summary.gain, units),
                },
              ),
            ].join(' · '),
            key: keys.trip.climbsSummary,
            style: context.pdlText.sub.copyWith(color: c.textDimmed),
          ),
          // Une étape dont la géométrie n'est pas chargée (en cours, échec, ou
          // au-delà de `kTripTrackStageCap`) n'a pas de carte : « Aucune
          // montée » serait faux.
          for (final TripStageDto stage in stages)
            if (stage.route == null ||
                geometries.containsKey(stage.route!.slug)) ...<Widget>[
              const SizedBox(height: PdlSpacing.cardTight),
              _StageClimbs(
                stage: stage,
                paletteIndex: paletteIndexes[stage.id],
                route: geometries[stage.route?.slug],
                palette: palette,
                onOpen: (int n) => onOpen(stage, n),
              ),
            ],
        ],
      ),
    );
  }
}

class _StageClimbs extends ConsumerWidget {
  const _StageClimbs({
    required this.stage,
    required this.paletteIndex,
    required this.route,
    required this.palette,
    required this.onOpen,
  });

  final TripStageDto stage;

  /// `null` : l'étape n'a pas de parcours, donc pas de trait (ledger `MOB-267`).
  final int? paletteIndex;
  final RouteDetailDto? route;
  final MapPalette palette;
  final ValueChanged<int> onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final RouteDto? own = stage.route;
    final RouteDetailDto? r = route;
    final List<RouteClimbRef> climbs = r == null
        ? const <RouteClimbRef>[]
        : routeClimbRefs(r.tracks);
    final int? index = paletteIndex;
    final ({Color color, bool dashed})? stroke = index == null
        ? null
        : palette.multiTrackStroke(index);
    return PdlCard(
      key: keys.trip.climbsStage(stage.id),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              if (stroke != null) ...<Widget>[
                PdlColorTrack(
                  color: stroke.color,
                  dashed: stroke.dashed,
                  casing: palette.casing,
                ),
                const SizedBox(width: PdlSpacing.chipGap),
              ],
              Expanded(child: Text(stage.name, style: t.cardTitle)),
            ],
          ),
          if (own != null)
            Text(
              <String>[
                AppFormatters.formatDistance(own.distance, units),
                AppFormatters.formatElevationGain(own.elevationGain, units),
              ].join(' · '),
              style: t.sub.copyWith(color: c.textDimmed),
            ),
          const SizedBox(height: PdlSpacing.chipGap),
          if (own == null)
            Text(
              'trips.climbs.noRoute'.tr(),
              style: t.sub.copyWith(color: c.textDimmed),
            )
          else if (climbs.isEmpty)
            // Géométrie chargée, parcours sans montée.
            Text(
              'trips.climbs.none'.tr(),
              style: t.sub.copyWith(color: c.textDimmed),
            )
          else
            RouteClimbsSection(
              refs: climbs,
              showHeader: false,
              rowKey: (int n) => keys.trip.climbsRow(stage.id, n),
              onOpenClimb: onOpen,
            ),
        ],
      ),
    );
  }
}
