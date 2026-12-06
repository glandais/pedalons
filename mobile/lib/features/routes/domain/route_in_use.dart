import 'package:dio/dio.dart';

import '../../../api/generated/export.dart';

/// Le code du refus d'effacer un parcours encore utilisé.
const String kRouteInUseCode = 'ROUTE_IN_USE';

/// Où sert encore un parcours qu'on voulait effacer pour de bon : des
/// sorties, des voyages, des étapes — supprimés ou non. [usages] est vide
/// quand la personne ne peut pas lire la corbeille de l'équipe : seuls les
/// compteurs sont alors donnés.
typedef RouteInUse = ({
  int rides,
  int trips,
  int stages,
  List<RouteInUseUsageDto> usages,
  bool truncated,
});

/// Lit un refus `ROUTE_IN_USE` dans [error], nul pour tout autre échec. Un
/// refus sans détail lisible (un corps tronqué) rend des compteurs à zéro et
/// aucune ligne : le refus reste reconnu.
RouteInUse? routeInUseOf(Object error) {
  if (error is! DioException) return null;
  final Object? data = error.response?.data;
  if (data is! Map<String, dynamic>) return null;
  if (data['code'] != kRouteInUseCode) return null;
  final Object? details = data['errorDetails'];
  if (details is Map<String, dynamic>) {
    try {
      final ErrorDetails parsed = ErrorDetails.fromJson(details);
      if (parsed is ErrorDetailsRouteInUse) {
        return (
          rides: parsed.rides,
          trips: parsed.trips,
          stages: parsed.stages,
          usages: parsed.usages,
          truncated: parsed.truncated,
        );
      }
    } catch (_) {
      // Un détail illisible ne masque pas le refus lui-même.
    }
  }
  return (
    rides: 0,
    trips: 0,
    stages: 0,
    usages: const <RouteInUseUsageDto>[],
    truncated: false,
  );
}
