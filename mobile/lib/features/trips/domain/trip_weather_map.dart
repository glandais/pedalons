import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../rides/domain/ride_weather_map.dart';
import '../../routes/domain/route_color_mode.dart';
import '../../routes/domain/route_wind.dart';
import '../../routes/domain/track_surfaces.dart';
import '../providers/trip_detail_provider.dart';
import '../providers/trip_weather_provider.dart';

/// Le vent sur les cartes d'un voyage (palier 3 lot B de
/// `docs/plans/archive/2026-10-24-weather-on-map.md`, ledger `MOB-94`) : la carte
/// d'ensemble (`TripMap`), chaque étape colorée par son propre vent, et la
/// carte du détail d'une étape.
///
/// Le leg d'une étape (`TripStageWeatherDto.leg`) a la forme de celui d'un
/// groupe : la règle d'affichage est la même ([showsWindOnMap]). Une étape
/// déjà partie arrive en `OUT_OF_RANGE` et n'a donc pas de mode ; un voyage
/// terminé ou annulé ne demande même pas sa météo.

/// Ce qui colore les cartes d'un voyage — **une clé pour le voyage** : la
/// carte d'ensemble et celle du détail d'une étape partagent le choix, comme
/// la carte encastrée, le plein écran et le profil d'un groupe partagent
/// `rideMapColorModeProvider` (ledger `MOB-105`). La carte d'ensemble, à une
/// couleur par étape, ne lit que « Météo », « Difficulté » ou ni l'un ni
/// l'autre ; le détail d'une étape lit aussi Pente | Revêtement.
///
/// En mémoire, **sur la pente par défaut** : on ne change pas le sens des
/// couleurs sans que la personne l'ait choisi. Chaque page qui l'offre l'écoute
/// pour le garder vivant tant qu'elle est montée, et ramène « Météo » ou « Difficulté » sur la
/// pente quand un refetch perd la prévision de ce qu'elle montre.
final tripMapColorModeProvider = StateProvider.autoDispose
    .family<RouteColorBy, TripKey>(
      (Ref ref, TripKey key) => RouteColorBy.grade,
    );

/// Ce que l'interrupteur de la carte d'ensemble propose — le `ColorByControl`
/// « Étapes | Pente | Revêtement | Météo | Difficulté » du site (ledgers
/// `WEB-247`, `WEB-329`) : chaque étape à sa couleur, à son vent, ou à sa
/// pente et son vent ensemble ; Pente et Revêtement, eux, **ouvrent une
/// étape** dans ce calque (`tripLayerStage`, ledger `MOB-261`) — ils ne
/// colorent rien sur « Tous », qui ne les montre jamais choisis. Il n'a pas
/// d'état à lui : « Étapes » est « ni Météo ni Difficulté » de
/// [tripMapColorModeProvider] ([watchTripMapWindColoring],
/// [setTripMapColorBy]).
enum TripMapColorBy { stages, grade, surface, wind, difficulty }

/// Ce que le vent colore sur les cartes de [key] : le vent (Météo), la pente
/// équivalente (Difficulté), `null` dans tout autre mode.
WindColoring? watchTripMapWindColoring(WidgetRef ref, TripKey key) =>
    windColoringOf(ref.watch(tripMapColorModeProvider(key)));

/// Le choix de l'interrupteur de la carte d'ensemble, lu dans [coloring].
TripMapColorBy tripMapColorByOf(WindColoring? coloring) => switch (coloring) {
  WindColoring.wind => TripMapColorBy.wind,
  WindColoring.difficulty => TripMapColorBy.difficulty,
  null => TripMapColorBy.stages,
};

/// Pose le choix [choice] de l'interrupteur Étapes | Pente | Revêtement |
/// Météo | Difficulté sur les cartes de [key]. « Étapes » ramène sur la pente
/// **seulement depuis Météo ou Difficulté** : un Revêtement choisi sur une
/// étape reste (ledger `MOB-105`). Pente et Revêtement posent le calque que
/// l'étape ouverte montrera.
void setTripMapColorBy(WidgetRef ref, TripKey key, TripMapColorBy choice) {
  final StateController<RouteColorBy> mode = ref.read(
    tripMapColorModeProvider(key).notifier,
  );
  switch (choice) {
    case TripMapColorBy.grade:
      mode.state = RouteColorBy.grade;
    case TripMapColorBy.surface:
      mode.state = RouteColorBy.surface;
    case TripMapColorBy.wind:
      mode.state = RouteColorBy.wind;
    case TripMapColorBy.difficulty:
      mode.state = RouteColorBy.difficulty;
    case TripMapColorBy.stages:
      if (mode.state.usesWind) mode.state = RouteColorBy.grade;
  }
}

/// Le leg à poser sur la carte de chaque étape, par `TripStageDto.id` :
/// seulement les étapes dont la prévision se montre ([showsWindOnMap]).
/// Vide sans réponse, pour un statut global qui ne montre rien
/// (`OUT_OF_RANGE`), ou un voyage terminé ou annulé.
Map<String, WeatherLegDto> tripMapWindLegs(TripDto trip, TripWeatherDto? dto) {
  if (dto == null ||
      trip.isPast ||
      trip.isCancelled ||
      !tripWeatherShowsAnything(dto)) {
    return const <String, WeatherLegDto>{};
  }
  return <String, WeatherLegDto>{
    for (final TripStageWeatherDto s in dto.stages)
      if (s.stageId != null && showsWindOnMap(s.leg)) s.stageId!: s.leg,
  };
}

/// La météo d'un voyage que ses cartes lisent : `null` pour un voyage
/// terminé ou annulé, qui ne la demande pas.
TripWeatherDto? watchTripMapWeather(WidgetRef ref, TripKey key, TripDto trip) =>
    trip.isPast || trip.isCancelled
    ? null
    : ref.watch(tripWeatherProvider(key)).value;

/// Garde vivant le mode des cartes de [trip] tant que la page qui l'appelle
/// dans son `build` est montée, et ramène « Météo » ou « Difficulté » sur la pente quand un
/// refetch perd
/// ce que la page colorait — [stillShows] vrai avant, faux après —,
/// pour qu'une prévision revenue ne recolore pas le tracé sans nouveau choix
/// (plan 2026-10-24-weather-on-map §4, la règle de la vue d'un groupe).
void listenTripMapWindMode(
  WidgetRef ref,
  TripKey key,
  TripDto trip, {
  required bool Function(Map<String, WeatherLegDto> legs) stillShows,
}) {
  ref.listen(
    tripMapColorModeProvider(key),
    (RouteColorBy? _, RouteColorBy _) {},
  );
  // Un voyage terminé ou annulé ne demande même pas sa météo.
  if (trip.isPast || trip.isCancelled) return;
  // **Perdre**, pas « ne pas avoir » : le mode est partagé à l'échelle du
  // voyage, si bien qu'une étape déjà partie (sans prévision) qu'on
  // rafraîchit ne doit pas l'éteindre pour les autres étapes.
  ref.listen(tripWeatherProvider(key), (
    AsyncValue<TripWeatherDto>? previous,
    AsyncValue<TripWeatherDto> next,
  ) {
    final bool showed = stillShows(tripMapWindLegs(trip, previous?.value));
    if (showed && !stillShows(tripMapWindLegs(trip, next.value))) {
      setTripMapColorBy(ref, key, TripMapColorBy.stages);
    }
  });
}

/// Les modes de la carte d'une étape choisie sur la page du voyage (ledger
/// `MOB-261`) — ceux de son interrupteur, de son plein écran et de son profil :
/// la pente toujours, le revêtement quand [route] (sa géométrie, chargée) l'a,
/// Météo et Difficulté quand [legs] ([tripMapWindLegs]) porte une prévision de
/// l'étape. Une étape sans parcours n'a que la pente : pas d'interrupteur.
List<RouteColorBy> tripStageColorModes(
  TripStageDto stage,
  RouteDetailDto? route,
  Map<String, WeatherLegDto> legs,
) {
  if (stage.route == null) return const <RouteColorBy>[RouteColorBy.grade];
  return routeColorModes(
    surfaces: route != null && hasTrackSurfaces(route.tracks),
    wind: legs.containsKey(stage.id),
  );
}
