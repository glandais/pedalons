import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../../rides/domain/ride_weather_display.dart';
import '../../../rides/presentation/widgets/ride_weather_summary_line.dart';
import '../../../rides/presentation/widgets/weather_leg_sections.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_weather_provider.dart';
import 'trip_stage_bar.dart';

/// La Météo des étapes sur « Tous » (ledger `MOB-261`, `StageWeatherTable`
/// au site, `WEB-329`) : **une ligne par étape** qui a un leg à dater, dans
/// l'ordre du voyage, sur deux niveaux et sans défilement horizontal (§7,
/// point 2 du plan 2026-12-18-voyage-etapes-app) — « 2 · sam. 14 · 09:00 »
/// et le nom de l'étape, puis température, vent et pluie
/// ([RideWeatherSummaryLine]), le tout dans le fuseau de l'étape. Toucher une
/// ligne ouvre l'étape sur sa météo ([onOpen]).
///
/// `UNAVAILABLE`, ou une lecture en échec : le titre et l'avis de
/// [WeatherUnavailableState], avec « Réessayer » — aucune carte d'étape ne le
/// dit. **Rien** en chargement, pour `OUT_OF_RANGE`, sans aucune prévision à
/// montrer, et pour un voyage terminé ou annulé, qui ne demande même pas sa
/// météo (la garde de `watchTripMapWeather`). Les cartes d'étape gardent leur
/// ligne de résumé.
class TripStagesWeather extends ConsumerWidget {
  const TripStagesWeather({
    super.key,
    required this.tripKey,
    required this.trip,
    required this.onOpen,
  });

  final TripKey tripKey;
  final TripDto trip;

  /// Une ligne touchée : la vue de son étape, sur sa météo.
  final ValueChanged<TripStageDto> onOpen;

  /// Un leg qui a des heures à dire : une prévision, ou son ouverture.
  static bool _dated(WeatherLegDto leg) =>
      switch (WeatherStatus.fromJson(leg.status)) {
        WeatherStatus.ok ||
        WeatherStatus.stale ||
        WeatherStatus.notYetAvailable => true,
        _ => false,
      };

  static bool _forecast(WeatherLegDto leg) =>
      switch (WeatherStatus.fromJson(leg.status)) {
        WeatherStatus.ok || WeatherStatus.stale => true,
        _ => false,
      };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Terminé ou annulé : aucune lecture, donc aucun appel.
    if (trip.isPast || trip.isCancelled) return const SizedBox.shrink();
    final AsyncValue<TripWeatherDto> state = ref.watch(
      tripWeatherProvider(tripKey),
    );
    void retry() => ref.invalidate(tripWeatherProvider(tripKey));
    // Une lecture en échec ; pendant « Réessayer », rien.
    if (state.hasError && !state.isLoading) return _unavailable(retry);
    final TripWeatherDto? dto = state.value;
    if (dto == null) return const SizedBox.shrink();
    if (WeatherStatus.fromJson(dto.status) == WeatherStatus.unavailable) {
      return _unavailable(retry);
    }
    if (!tripWeatherShowsAnything(dto)) return const SizedBox.shrink();

    final List<(TripStageDto, TripStageWeatherDto)> rows =
        <(TripStageDto, TripStageWeatherDto)>[
          for (final TripStageDto s in trip.orderedStages)
            if (stageWeatherFor(dto, s.id) case final TripStageWeatherDto w
                when _dated(w.leg))
              (s, w),
        ];
    if (!rows.any(
      ((TripStageDto, TripStageWeatherDto) r) => _forecast(r.$2.leg),
    )) {
      return const SizedBox.shrink();
    }

    return DetailSection(
      key: keys.trip.stagesWeather,
      title: 'trips.weather.stagesTitle'.tr(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(
            'trips.weather.stagesCaption'.tr(),
            style: context.pdlText.sub.copyWith(color: context.pdl.textDimmed),
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          for (final (TripStageDto stage, TripStageWeatherDto weather) in rows)
            _StageWeatherRow(
              key: keys.trip.stagesWeatherRow(stage.slug),
              stage: stage,
              weather: weather,
              onTap: () => onOpen(stage),
            ),
        ],
      ),
    );
  }

  Widget _unavailable(VoidCallback retry) => DetailSection(
    key: keys.trip.stagesWeatherUnavailable,
    title: 'trips.weather.stagesTitle'.tr(),
    child: WeatherUnavailableState(onRetry: retry),
  );
}

/// Une ligne de la Météo des étapes, sur deux niveaux : « 2 · sam. 14 ·
/// 09:00 » et le nom ; dessous, la ligne de résumé. 44 px au moins de haut.
class _StageWeatherRow extends StatelessWidget {
  const _StageWeatherRow({
    super.key,
    required this.stage,
    required this.weather,
    required this.onTap,
  });

  final TripStageDto stage;
  final TripStageWeatherDto weather;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final String head =
        '${TripStageBar.chipLabel(stage)} · '
        '${formatWeatherTime(weather.leg.startTime, stage.timezone)}';
    final RideWeatherSummaryDto? summary = weather.summary;
    final bool line = RideWeatherSummaryLine.shows(
      summary,
      announcesOpening: true,
    );

    return Semantics(
      button: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: PdlRadii.mdAll,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: PdlMetrics.tapTarget),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: PdlSpacing.chipGap),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text.rich(
                        TextSpan(
                          children: <InlineSpan>[
                            TextSpan(text: head, style: t.statValue),
                            TextSpan(
                              text: '  ${stage.name}',
                              style: t.sub.copyWith(color: c.textDimmed),
                            ),
                          ],
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (line)
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: RideWeatherSummaryLine(
                            summary: summary,
                            announcesOpening: true,
                            timezone: stage.timezone,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: PdlSpacing.chipGap),
                Icon(PdlIcons.chevronRight, size: 20, color: c.textDimmed),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
