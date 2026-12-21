import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/publication_stats_line.dart';
import '../../../../core/widgets/zone_mention_line.dart';
import '../../../../keys.dart';
import '../../../rides/presentation/widgets/map_track_palette.dart';
import '../../../rides/presentation/widgets/ride_weather_summary_line.dart';

/// Une étape dans la liste du voyage (ledger `MOB-134`, lot 9, KIT §8,
/// maquettes `voyage-etapes-mobile-cible`, `voyage-une-etape-mobile-cible`) :
///
/// 1. le rang, le titre de l'étape et le repère de couleur de son tracé ;
/// 2. le départ « ven. 20 nov. · 08:30 », horloge devant, dans le fuseau de
///    l'étape, et la mention de fuseau quand le lecteur est ailleurs ; puis
///    « Autun → Château-Chinon », ses lieux de départ et d'arrivée
///    ([stagePlacesLine], règle R11) ;
/// 3. la ligne de chiffres ([PublicationStatsLine]) : distance · D+ · vitesse ;
/// 4. la ligne météo ([RideWeatherSummaryLine]), au format de la carte de
///    groupe : plage de températures · vent (flèche) · « Pluie N % ».
///
/// **Ni nom de parcours ni vignette** (KIT §8) : le titre de l'étape dit déjà
/// où elle va, et la carte du voyage, juste au-dessus, la dessine.
///
/// La couleur du repère est celle du tracé sur la carte ([paletteIndex]) : la
/// carte n'a pas de légende, c'est ce repère qui la remplace (KIT §8). Une
/// étape sans parcours n'a pas de tracé, donc pas de repère.
///
/// Au-delà de dix étapes la palette cycle. Ce n'est pas idéal — deux étapes
/// portent alors la même couleur — mais la maquette ne dit rien de ce cas et
/// inventer une onzième teinte hors charte serait pire.
///
/// **« Parcours à venir »** ([routePending]) sous le nom, comme sur la carte
/// d'un groupe (`RideGroupCard.routePending`, ledgers `MOB-261`, `WEB-346`).
///
/// **Pas de « GPS »** (ledger `MOB-261`, `WEB-346`) : il est dans l'en-tête
/// de la page, sur la vue de l'étape — un seul par écran (docs/LEDGER_*.md
/// MOB-184).
class StageCard extends ConsumerWidget {
  const StageCard({
    super.key,
    required this.stage,
    required this.paletteIndex,
    required this.selected,
    required this.onTap,
    this.onSelect,
    this.weather,
    this.routePending = false,
  });

  final TripStageDto stage;

  /// L'indice de couleur de l'étape (`TripDto.stagePaletteIndexes`), `null`
  /// sans parcours : ni trait, ni l'espace qui le précède (ledger `MOB-267`).
  final int? paletteIndex;

  /// Le résumé météo de l'étape (`TripStageWeatherDto.summary`), apparié par
  /// `stageId` par l'écran du voyage. Absent — ou sans rien à montrer —, la
  /// carte ne réserve aucune place.
  final RideWeatherSummaryDto? weather;

  /// Sélectionnée depuis la carte : la carte s'entoure d'indigo.
  final bool selected;

  /// Ouvrir l'étape.
  final VoidCallback onTap;

  /// Sélectionner sans naviguer — la moitié « liste » de la sélection croisée.
  final VoidCallback? onSelect;

  /// « Parcours à venir » : la page en décide (`stageRoutePending`).
  final bool routePending;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final MapPalette palette = watchMapTrackPalette(context, ref);
    final int? paletteIndex = this.paletteIndex;
    final ({Color color, bool dashed})? trackStroke = paletteIndex == null
        ? null
        : palette.multiTrackStroke(paletteIndex);
    final RouteDto? route = stage.route;
    final DateTime? instant = DateTime.tryParse(stage.dateTime);

    return PdlCard(
      selected: selected,
      onTap: onTap,
      onLongPress: onSelect,
      padding: PdlCardPadding.tight,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          PdlNumberPill(
            value: stage.stageIndex,
            semanticLabel: 'trips.stage.numberOf'.tr(
              namedArgs: <String, String>{
                'index': '${stage.stageIndex}',
                'total': '${stage.stageCount}',
              },
            ),
          ),
          const SizedBox(width: PdlSpacing.chipGap),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Row(
                  children: <Widget>[
                    Flexible(
                      child: Text(
                        stage.name,
                        style: t.cardTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    if (trackStroke != null) ...<Widget>[
                      const SizedBox(width: 6),
                      PdlColorTrack(
                        color: trackStroke.color,
                        dashed: trackStroke.dashed,
                        casing: palette.casing,
                        shape: PdlColorTrackShape.legend,
                      ),
                    ],
                  ],
                ),
                if (routePending)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      'rides.routeUpcoming'.tr(),
                      key: keys.trip.stageRoutePendingOnCard(stage.slug),
                      style: t.sub.copyWith(color: c.textDimmed),
                    ),
                  ),
                if (instant != null) ...<Widget>[
                  const SizedBox(height: 2),
                  Row(
                    key: keys.trip.stageDeparture(stage.slug),
                    children: <Widget>[
                      Icon(PdlIcons.time, size: 14, color: c.primary),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          AppFormatters.formatDeparture(
                            instant,
                            stage.timezone,
                          ),
                          style: t.statValue,
                        ),
                      ),
                    ],
                  ),
                ],
                // L'étape dans son fuseau, et la mention en seconde ligne
                // quand le lecteur est ailleurs (docs/LEDGER_*.md API-60).
                ?ZoneMentionLine.maybe(stage.dateTime, stage.timezone),
                // « Autun → Château-Chinon » : ce sont les lieux qui
                // distinguent les étapes (règle R11, KIT §9).
                if (stagePlacesLine(stage) case final String places)
                  Padding(
                    key: keys.trip.stagePlaces(stage.slug),
                    padding: const EdgeInsets.only(top: 2),
                    child: Row(
                      children: <Widget>[
                        Icon(PdlIcons.route, size: 14, color: c.textDimmed),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            places,
                            style: t.sub,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                  ),
                if (route != null || stage.averageSpeed != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: PublicationStatsLine(
                      distanceMeters: route?.distance,
                      elevationGainMeters: route?.elevationGain,
                      speedKmh: stage.averageSpeed,
                      units: units,
                    ),
                  ),
                if (RideWeatherSummaryLine.shows(
                  weather,
                  announcesOpening: true,
                ))
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: RideWeatherSummaryLine(
                      summary: weather,
                      announcesOpening: true,
                      timezone: stage.timezone,
                      units: units,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: PdlSpacing.chipGap),
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(PdlIcons.chevronRight, size: 20, color: c.textDimmed),
          ),
        ],
      ),
    );
  }
}

/// La ligne « Départ → Arrivée » d'une carte d'étape (règle R11, KIT §9) :
/// les noms des lieux de départ et d'arrivée de l'étape, le seul qui existe
/// quand l'autre manque, `null` sans aucun. Elle ne se répète pas quand le
/// titre de l'étape la dit déjà mot pour mot.
String? stagePlacesLine(TripStageDto stage) {
  String? clean(String? s) {
    final String? v = s?.trim();
    return v == null || v.isEmpty ? null : v;
  }

  final String? from = clean(stage.startPlace?.name);
  final String? to = clean(stage.endPlace?.name);
  if (from == null && to == null) return null;
  final String line = from != null && to != null
      ? '$from → $to'
      : (from ?? to)!;
  return line == stage.name.trim() ? null : line;
}
