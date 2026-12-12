import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../core/pdl/elevation/elevation_samples.dart';
import '../../../core/theme/map_colors.generated.dart';
import '../../routes/domain/route_elevation_builder.dart';
import '../../routes/domain/route_wind.dart';
import '../../routes/domain/shown_route.dart';
import '../../routes/domain/track_slope_colors.dart';
import '../../routes/domain/track_surfaces.dart';
import '../../routes/domain/track_wind_bars.dart';
import '../domain/trip_weather_map.dart';
import 'trip_detail_provider.dart';
import 'trip_tracks_provider.dart';
import 'trip_weather_provider.dart';

/// Une étape du profil global : son tracé, et l'abscisse où il commence.
@immutable
class TripElevationStage {
  const TripElevationStage({
    required this.stageId,
    required this.start,
    required this.route,
    required this.tracks,
  });

  final String stageId;

  /// En mètres, sur l'axe du voyage.
  final double start;
  final ShownRoute route;

  /// Les pistes de [route], **recopiées** : deux étapes sur le même parcours
  /// n'ont pas le même vent, et les valeurs par barre s'indexent par identité.
  final List<TrackDto> tracks;
}

/// Le profil global d'un voyage, et ce qui lui manque.
@immutable
class TripElevation {
  const TripElevation({
    required this.samples,
    required this.stages,
    required this.gaps,
  });

  final ElevationSamples samples;

  /// Les étapes du profil, dans l'ordre, sans celles qui manquent.
  final List<TripElevationStage> stages;

  /// Les pistes bout à bout, alignées sur les points de [samples].
  List<TrackDto> get tracks => <TrackDto>[
    for (final TripElevationStage s in stages) ...s.tracks,
  ];

  /// Les étapes dont la géométrie n'a pas pu être chargée. Le graphique les
  /// enjambe ; le rendre sans le dire ferait passer une traversée trouée pour
  /// une traversée complète, et fausserait la lecture du dénivelé.
  final List<String> gaps;

  bool get hasGaps => gaps.isNotEmpty;
}

/// Le profil altimétrique global, concaténé.
///
/// **Aucune requête à lui.** Il lit les géométries que [tripTracksProvider] a
/// déjà chargées en un seul appel groupé pour la carte, et en tire le profil :
/// les coordonnées du contrat portent l'altitude et le cumul, donc tout est
/// déjà là. Avant, cet écran faisait un appel de profil **par étape** — jusqu'à
/// douze, avec un pool de quatre et un budget d'échantillons réparti au
/// prorata de la distance — pour reconstruire une donnée qu'il tenait en
/// mémoire à une résolution moindre.
///
/// Chaque étape est **décalée de la distance cumulée** de celles qui la
/// précèdent, si bien que l'axe court de 0 à la distance totale du voyage.
/// L'agrégation en barres n'a lieu **qu'une fois, sur l'ensemble** : agréger
/// étape par étape donnerait des barres de largeurs différentes selon la
/// longueur de l'étape.
final tripElevationProvider =
    Provider.family<AsyncValue<TripElevation?>, TripKey>((
      Ref ref,
      TripKey key,
    ) {
      final AsyncValue<TripDto> detail = ref.watch(tripDetailProvider(key));
      final TripDto? trip = detail.value;
      if (trip == null) {
        return detail.hasError
            ? AsyncValue<TripElevation?>.error(
                detail.error!,
                detail.stackTrace!,
              )
            : const AsyncValue<TripElevation?>.loading();
      }

      final TripTracksState tracks = ref.watch(tripTracksProvider(key));

      // Le même plafond que la carte : au-delà, le profil couvre ce que la
      // carte couvre, et pas davantage.
      final List<TripStageDto> stages = trip.orderedStages
          .where((TripStageDto s) => s.route != null)
          .take(kTripTrackStageCap)
          .toList();
      if (stages.isEmpty) return const AsyncValue<TripElevation?>.data(null);

      // Tant que le lot n'a pas fini, on ne montre pas un profil amputé qui se
      // compléterait ensuite : le graphique bougerait sous l'œil.
      if (tracks.isLoading) return const AsyncValue<TripElevation?>.loading();

      final List<ElevationPoint> points = <ElevationPoint>[];
      final List<TripElevationStage> drawn = <TripElevationStage>[];
      final List<String> gaps = <String>[];
      double offset = 0;

      for (final TripStageDto stage in stages) {
        final RouteDetailDto? geometry = tracks.geometries[stage.route!.slug];
        final List<ElevationPoint>? stagePoints = geometry?.elevationPoints;
        if (geometry == null || stagePoints == null) {
          // Le trou est **enjambé, pas masqué** : l'axe avance quand même de la
          // distance de l'étape, sans quoi les étapes suivantes se
          // retrouveraient au mauvais kilomètre.
          gaps.add(stage.name);
          offset += stage.route!.distance;
          continue;
        }
        drawn.add(
          TripElevationStage(
            stageId: stage.id,
            start: offset,
            route: geometry.shown,
            tracks: <TrackDto>[
              for (final TrackDto t in geometry.tracks) t.copyWith(),
            ],
          ),
        );
        // **Tous** les points, le premier compris : il forme avec le dernier
        // de l'étape précédente un segment de longueur nulle, sans poids, qui
        // est le pont entre deux pistes qu'attendent `gradeBars` et `windBars`.
        for (int p = 0; p < stagePoints.length; p++) {
          final ElevationPoint point = stagePoints[p];
          points.add(
            ElevationPoint(
              distance: offset + point.distance,
              elevation: point.elevation,
              grade: p == 0 ? null : point.grade,
            ),
          );
        }
        offset += stagePoints.last.distance;
      }

      if (points.length < 2) {
        return const AsyncValue<TripElevation?>.data(null);
      }

      return AsyncValue<TripElevation?>.data(
        TripElevation(
          samples: ElevationSamples.fromPoints(
            points,
            // `totalDistance` du voyage prime : c'est lui que porte l'axe, et
            // il reste juste même quand une étape manque.
            totalDistance: trip.totalDistance ?? offset,
          ),
          stages: drawn,
          gaps: gaps,
        ),
      );
    }, isAutoDispose: true);

/// La pente lissée sous chaque barre du profil global et sa couleur, au ton du
/// thème, **mémorisées** avec lui : le painter compare par identité (ledger
/// `MOB-224`). `null` sans profil.
final tripGradeBarsProvider =
    Provider.family<GradeBars?, ({TripKey key, MapTone tone})>((
      Ref ref,
      ({TripKey key, MapTone tone}) arg,
    ) {
      final TripElevation? e = ref.watch(tripElevationProvider(arg.key)).value;
      return e == null
          ? null
          : gradeBars(e.samples, e.tracks, palette: MapPalette.of(arg.tone));
    }, isAutoDispose: true);

/// Le revêtement sous chaque barre du profil global, pour son info-bulle.
/// `null` sans profil ou sans étape au revêtement connu.
final tripSurfaceBarsProvider = Provider.family<List<TrackSurface?>?, TripKey>((
  Ref ref,
  TripKey key,
) {
  final TripElevation? e = ref.watch(tripElevationProvider(key)).value;
  if (e == null) return null;
  final List<TrackDto> tracks = e.tracks;
  return hasTrackSurfaces(tracks) ? barSurfaces(e.samples, tracks) : null;
}, isAutoDispose: true);

/// Le vent sous chaque barre du profil global, coloré pour `coloring` (Météo
/// ou Difficulté, ledger `WEB-247`) : chaque étape lit **son** leg, une étape
/// sans prévision reste inconnue — au bleu neutre dans les deux modes. `null`
/// sans profil ni prévision.
final tripWindBarsProvider =
    Provider.family<
      WindBars?,
      ({TripKey key, MapTone tone, WindColoring coloring})
    >((Ref ref, ({TripKey key, MapTone tone, WindColoring coloring}) arg) {
      final TripDto? trip = ref.watch(tripDetailProvider(arg.key)).value;
      final TripElevation? e = ref.watch(tripElevationProvider(arg.key)).value;
      // Un voyage terminé ou annulé ne demande même pas sa météo.
      if (trip == null || e == null || trip.isPast || trip.isCancelled) {
        return null;
      }
      final Map<String, WeatherLegDto> legs = tripMapWindLegs(
        trip,
        ref.watch(tripWeatherProvider(arg.key)).value,
      );
      if (!e.stages.any(
        (TripElevationStage s) => legs.containsKey(s.stageId),
      )) {
        return null;
      }
      return windBarsOf(
        e.samples,
        e.tracks,
        <List<PointWind?>>[
          for (final TripElevationStage s in e.stages)
            if (legs[s.stageId] case final WeatherLegDto leg)
              ...pointRelativeWinds(s.route.lines, leg.checkpoints)
            else
              for (final TrackDto t in s.tracks)
                List<PointWind?>.filled(t.line.coordinates.length, null),
        ],
        palette: MapPalette.of(arg.tone),
        coloring: arg.coloring,
      );
    }, isAutoDispose: true);
