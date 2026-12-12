import 'route_wind.dart';
import 'track_surfaces.dart';

/// L'interrupteur **unique** Pente | Revêtement | Météo | Difficulté d'une carte de parcours
/// (ledger `MOB-105`), la logique de `useWindColorMode` au site
/// (`frontend/src/hooks/useWindColorMode.tsx`) : un choix partagé par la carte
/// encastrée, son plein écran et le profil.
///
/// * il ne propose que les modes disponibles — le revêtement quand une piste
///   l'a ([hasTrackSurfaces]), Météo quand le leg a une prévision à montrer ;
/// * Météo n'est jamais le mode par défaut : le choix part sur la pente ;
///   Difficulté (ledger `WEB-247`) se pose à côté de Météo, partout où Météo
///   l'est — une carte à plusieurs tracés comprise, comme au site depuis le
///   11 décembre 2026 —, jamais par défaut non plus ;
/// * un mode devenu indisponible (revêtement absent, prévision perdue) se lit
///   comme la pente ([resolveRouteColorBy]) ;
/// * le profil suit Pente | Revêtement, et reste sur la pente en Météo et en
///   Difficulté : ce sont les barres du vent qui le
///   recolorent.

/// Les modes proposés, dans l'ordre de l'interrupteur.
List<RouteColorBy> routeColorModes({
  required bool surfaces,
  required bool wind,
}) => <RouteColorBy>[
  RouteColorBy.grade,
  if (surfaces) RouteColorBy.surface,
  if (wind) RouteColorBy.wind,
  if (wind) RouteColorBy.difficulty,
];

/// Ce que colore le vent du leg dans [mode] : le vent (Météo), la pente
/// équivalente (Difficulté), `null` pour les autres modes.
WindColoring? windColoringOf(RouteColorBy mode) => switch (mode) {
  RouteColorBy.wind => WindColoring.wind,
  RouteColorBy.difficulty => WindColoring.difficulty,
  _ => null,
};

/// Le mode effectif : [chosen] s'il est proposé, la pente sinon.
RouteColorBy resolveRouteColorBy(
  RouteColorBy chosen,
  List<RouteColorBy> modes,
) => modes.contains(chosen) ? chosen : RouteColorBy.grade;
