import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../rides/domain/ride_weather_map.dart' show chainedMeasures;
import 'climb_sections.dart';

/// Une montée d'un parcours, avec son numéro et la piste qui la porte
/// (docs/LEDGER_*.md MOB-264).
///
/// `startDistance` / `endDistance` sont des mesures `M` de **cette** piste :
/// la géométrie, la pente et le revêtement de la montée se lisent sur
/// `tracks[trackIndex]`. [offset] les ramène au km du parcours, **seulement
/// pour les écrire** (ledger `MOB-265`).
@immutable
class RouteClimbRef {
  const RouteClimbRef({
    required this.number,
    required this.trackIndex,
    required this.climb,
    this.offset = 0,
  });

  /// À partir de 1, dans l'ordre de la liste des montées — celui de
  /// `RouteClimbs.allClimbs`, et du `?montee=N` du site.
  final int number;
  final int trackIndex;
  final ClimbDto climb;

  /// Ce qu'il faut ajouter à une mesure `M` de la piste pour dire le km du
  /// parcours, celui de `RouteDto.distance` et des points du parcours : les
  /// pistes bout à bout, saut nul ([chainedMeasures]). 0 sur la première
  /// piste d'un parcours dont les mesures partent de 0.
  final double offset;

  double get routeStart => climb.startDistance.toDouble() + offset;
  double get routeEnd => climb.endDistance.toDouble() + offset;
}

final Expando<List<RouteClimbRef>> _refsOf = Expando<List<RouteClimbRef>>(
  'routeClimbRefs',
);
final Expando<List<List<double>>> _pointsOf = Expando<List<List<double>>>(
  'climbPoints',
);

/// Les montées de [tracks], toutes pistes confondues, dans l'ordre du serveur.
/// Le même résultat pour la même liste de pistes (celle du DTO).
List<RouteClimbRef> routeClimbRefs(List<TrackDto> tracks) =>
    _refsOf[tracks] ??= _computeRefs(tracks);

/// Les points de [climb] sur [track], **le même objet d'un appel à l'autre** :
/// `PdlMapTrack.==` compare les lignes par identité, et une géométrie neuve à
/// chaque `build` ferait reposer toutes les couches de la carte.
List<List<double>> climbLine(TrackDto track, ClimbDto climb) =>
    _pointsOf[climb] ??= climbPoints(
      track.line.coordinates,
      climb.startDistance.toDouble(),
      climb.endDistance.toDouble(),
    );

List<RouteClimbRef> _computeRefs(List<TrackDto> tracks) {
  final List<RouteClimbRef> refs = <RouteClimbRef>[];
  final List<List<double>> chained = chainedMeasures(<List<List<double>>>[
    for (final TrackDto track in tracks) track.line.coordinates,
  ]);
  for (int t = 0; t < tracks.length; t++) {
    final List<List<double>> line = tracks[t].line.coordinates;
    final double offset = line.isEmpty
        ? 0
        : chained[t].first - (line.first.length >= 4 ? line.first[3] : 0);
    for (final ClimbDto climb in tracks[t].climbs) {
      refs.add(
        RouteClimbRef(
          number: refs.length + 1,
          trackIndex: t,
          climb: climb,
          offset: offset,
        ),
      );
    }
  }
  return refs;
}

/// Le nom d'une montée à écrire, dans la langue de [languageCode] (ledger
/// `WEB-367`), comme le site : le français garde `ClimbDto.name` tel quel
/// (« Côte de X », « Montée de X », nom d'un col) ; l'anglais écrit
/// « Climb to X » quand l'API rend le lieu et le type (`namePlace` et
/// `nameKind`), sinon le nom tel quel, sinon « Climb N ».
String climbDisplayName(
  ClimbDto climb, {
  required int number,
  String? languageCode,
}) {
  // La langue de l'app, posée sur `Intl` par `app.dart` : un écran n'a pas à
  // la passer (et un test sans `EasyLocalization` n'a pas de `context.locale`).
  final String language = languageCode ?? Intl.getCurrentLocale();
  final String? name = climb.name;
  final String? place = climb.namePlace;
  if (name != null &&
      place != null &&
      climb.nameKind != null &&
      !language.toLowerCase().startsWith('fr')) {
    return 'routes.climbTo'.tr(namedArgs: <String, String>{'place': place});
  }
  return name ??
      'routes.climbNumber'.tr(namedArgs: <String, String>{'index': '$number'});
}
