import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../rides/domain/ride_weather_map.dart';
import '../../../rides/presentation/widgets/map_track_palette.dart';
import '../../../rides/presentation/widgets/ride_weather_map_markers.dart';
import '../../../rides/presentation/widgets/weather_map_layer.dart';
import '../../../routes/domain/route_color_mode.dart';
import '../../../routes/domain/shown_route.dart';
import '../../../routes/domain/track_surfaces.dart';
import '../../../routes/presentation/widgets/route_map.dart';
import '../../providers/gpx_preview_provider.dart';

/// Ce qui colore le tracé d'un aperçu — Pente, Revêtement ou Météo —,
/// partagé par la fiche et sa carte plein écran (le `?color=` du site) : le
/// choix fait dans l'une se retrouve dans l'autre.
final gpxPreviewColorModeProvider = StateProvider.family<RouteColorBy, String>(
  (Ref ref, String previewId) => RouteColorBy.grade,
);

/// Le leg dont le vent peut colorer le tracé d'un aperçu daté, `null` sans
/// prévision exploitable — la règle des cartes de sortie (`showsWindOnMap`).
WeatherLegDto? watchGpxPreviewWindLeg(WidgetRef ref, GpxPreviewDto preview) {
  if (preview.departureTime == null) return null;
  final WeatherLegDto? leg = ref
      .watch(gpxPreviewWeatherProvider(preview.id))
      .value
      ?.legs
      .firstOrNull;
  return showsWindOnMap(leg) ? leg : null;
}

/// Les modes qu'offre l'interrupteur d'un aperçu, et celui qui vaut.
({List<RouteColorBy> modes, RouteColorBy colorBy, WeatherLegDto? windLeg})
watchGpxPreviewColorMode(WidgetRef ref, GpxPreviewDto preview) {
  final WeatherLegDto? leg = watchGpxPreviewWindLeg(ref, preview);
  final List<RouteColorBy> modes = routeColorModes(
    surfaces: hasTrackSurfaces(preview.tracks),
    wind: leg != null,
  );
  final RouteColorBy colorBy = resolveRouteColorBy(
    ref.watch(gpxPreviewColorModeProvider(preview.id)),
    modes,
  );
  return (
    modes: modes,
    colorBy: colorBy,
    windLeg: colorBy.usesWind ? leg : null,
  );
}

/// La couche de la carte d'un aperçu (docs/LEDGER_*.md MOB-178), comme
/// l'était celle de l'ancienne page d'une étape (ledger `MOB-261`) : en mode
/// Météo, le tracé coloré
/// par le vent, les pastilles et la goutte à l'heure du fuseau du départ ; de
/// quoi nourrir, en plein écran, la légende et le tiroir. Encastrée, une pastille touchée ouvre le plein écran.
RouteMapLayerBuilder gpxPreviewMapLayer(GpxPreviewDto preview) =>
    (
      BuildContext context,
      WidgetRef ref,
      ShownRoute route, {
      required bool fullscreen,
    }) {
      final mode = watchGpxPreviewColorMode(ref, preview);
      final WeatherLegDto? windLeg = mode.windLeg;
      final UnitSystem units = ref.watch(unitSystemProvider);
      final MapTone tone = watchMapTone(context, ref);
      final String? zone = preview.departureTimezone;
      final RideWeatherDto? weather = preview.departureTime == null
          ? null
          : ref.watch(gpxPreviewWeatherProvider(preview.id)).value;
      return RouteMapLayer(
        colorBy: mode.colorBy,
        modes: mode.modes,
        onColorByChanged: (RouteColorBy v) =>
            ref.read(gpxPreviewColorModeProvider(preview.id).notifier).state =
                v,
        windLeg: watchGpxPreviewWindLeg(ref, preview),
        attribution: weather?.attribution,
        segmentColors: windLeg == null
            ? null
            : weatherTrackColors(
                route,
                windLeg,
                palette: MapPalette.of(tone),
                coloring: windColoringOf(mode.colorBy)!,
              ),
        markers: windLeg == null
            ? const <PdlMapMarker>[]
            : weatherMarkersOnRoute(
                route,
                windLeg,
                units: units,
                timezone: zone,
              ),
        onMarkerTapped: windLeg == null
            ? null
            : fullscreen
            ? (BuildContext context, String id) => openWeatherMapMarker(
                context,
                id,
                leg: windLeg,
                units: units,
                timezone: zone,
              )
            : (BuildContext context, String _) =>
                  PdlMapHero.openFullscreen(context),
      );
    };
