import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/elevation/elevation_samples.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../routes/domain/route_wind.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/trace_legend.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/trace_profile.dart';
import '../../domain/trip_weather_map.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_elevation_provider.dart';
import '../../providers/trip_tracks_provider.dart';

/// Le profil du voyage entier et son échelle ([TraceProfile]), sur la page et
/// dans le tiroir du plein écran (docs/LEDGER_*.md MOB-224) : coloré par la
/// pente, avec la bande du vent de chaque étape en Météo, ou par la pente
/// équivalente en Difficulté (ledger `WEB-247`). Aucun appel de plus :
/// les géométries viennent du lot de la carte.
class TripProfile extends ConsumerWidget {
  const TripProfile({
    super.key,
    required this.tripKey,
    required this.trip,
    this.cursor,
    this.height = PdlMetrics.detailElevation,
    this.profileKey,
  });

  final TripKey tripKey;
  final TripDto trip;

  /// Le réticule partagé avec la carte ; `null` : le profil tient le sien.
  final ValueNotifier<double?>? cursor;
  final double height;
  final Key? profileKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final MapTone tone = toneOfBrightness(Theme.of(context).brightness);
    final WindColoring? coloring = watchTripMapWindColoring(ref, tripKey);
    return TraceProfile(
      samples: ref
          .watch(tripElevationProvider(tripKey))
          .whenData<ElevationSamples?>((TripElevation? e) => e?.samples),
      mode: switch (coloring) {
        WindColoring.wind => RouteColorBy.wind,
        WindColoring.difficulty => RouteColorBy.difficulty,
        null => RouteColorBy.grade,
      },
      onRetry: () => ref.invalidate(tripTracksProvider(tripKey)),
      grades: ref.watch(tripGradeBarsProvider((key: tripKey, tone: tone))),
      surfaces: ref.watch(tripSurfaceBarsProvider(tripKey)),
      wind: ref.watch(
        tripWindBarsProvider((
          key: tripKey,
          tone: tone,
          coloring: coloring ?? WindColoring.wind,
        )),
      ),
      windLegend: watchTripWindLegend(
        ref,
        tripKey,
        trip,
        coloring: coloring ?? WindColoring.wind,
      ),
      cursor: cursor,
      height: height,
      profileKey: profileKey,
    );
  }
}

/// La légende du vent des étapes de [trip] dans le mode [coloring], sans
/// celles de [hidden] : leurs
/// parts **additionnées**, et ce qu'elles recouvrent — toutes les étapes
/// tracées, ou seulement celles qui ont une prévision (une étape partie ou trop
/// lointaine n'en a pas). `null` quand aucune étape colorée n'est dessinée.
WindLegend? watchTripWindLegend(
  WidgetRef ref,
  TripKey tripKey,
  TripDto trip, {
  Set<String> hidden = const <String>{},
  WindColoring coloring = WindColoring.wind,
}) {
  final TripTracksState state = ref.watch(tripTracksProvider(tripKey));
  final TripWeatherDto? weather = watchTripMapWeather(ref, tripKey, trip);
  final Map<String, WeatherLegDto> windLegs = tripMapWindLegs(trip, weather);
  final List<TripStageDto> drawn = <TripStageDto>[
    for (final TripStageDto s in trip.orderedStages)
      if (!hidden.contains(s.id) && state.geometries.containsKey(s.route?.slug))
        s,
  ];
  final List<TripStageDto> colored = <TripStageDto>[
    for (final TripStageDto s in drawn)
      if (windLegs.containsKey(s.id)) s,
  ];
  if (colored.isEmpty) return null;
  final String? scope = colored.length == drawn.length
      ? (colored.length > 1
            ? 'trips.weather.mapSharesAll'.tr(
                namedArgs: <String, String>{'count': '${colored.length}'},
              )
            : null)
      : colored.length == 1
      ? 'trips.weather.mapSharesOne'.tr(
          namedArgs: <String, String>{'stage': colored.single.name},
        )
      : 'trips.weather.mapSharesSome'.tr(
          namedArgs: <String, String>{
            'count': '${colored.length}',
            'total': '${drawn.length}',
          },
        );
  return WindLegend.combined(
    <WeatherLegDto>[for (final TripStageDto s in colored) windLegs[s.id]!],
    coloring: coloring,
    scopeNote: scope,
    unknownWind:
        colored.length < drawn.length ||
        colored.any(
          (TripStageDto s) => hasUnknownWind(
            state.geometries[s.route!.slug]!.shown,
            windLegs[s.id]!,
          ),
        ),
    attribution: weather?.attribution,
  );
}
