import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/pdl/pdl.dart';
import '../../../../keys.dart';
import '../../domain/track_surfaces.dart';

/// Un mode d'un [MapColorModeSwitch] : sa valeur, son libellé déjà traduit, et
/// la clé de son segment (celle qu'un test touche).
class MapColorModeOption<T> {
  const MapColorModeOption({
    required this.value,
    required this.label,
    this.key,
  });

  final T value;
  final String label;
  final Key? key;
}

/// L'interrupteur segmenté qui choisit ce que colore une carte — le dessin
/// commun de [RouteColorModeSwitch] (Pente | Revêtement | Météo | Difficulté) et de celui
/// de la carte d'ensemble d'un voyage (Étapes | Météo) : sous la carte
/// encastrée, ou dans la carte du bas du plein écran ([overMap],
/// `traceMapBottomLayer`).
///
/// Avec moins de deux [options], il n'y a rien à choisir : rien ne se rend.
class MapColorModeSwitch<T> extends StatelessWidget {
  const MapColorModeSwitch({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
    required this.semanticLabel,
    this.overMap = false,
  });

  final List<MapColorModeOption<T>> options;
  final T value;
  final ValueChanged<T> onChanged;

  /// Ce que l'interrupteur colore, pour les lecteurs d'écran, déjà traduit.
  final String semanticLabel;

  /// Vrai quand il est posé sur la carte, dans la carte du bas
  /// (`traceMapBottomLayer`) : il en prend **toute la largeur**, et c'est
  /// elle qui porte la surface, le filet et l'ombre (ledger
  /// `docs/LEDGER_*.md MOB-129`). Faux
  /// sous la carte encastrée : à gauche, borné à [_segmentWidth] par segment.
  final bool overMap;

  /// La largeur d'un segment sous la carte : trois segments étirés sur toute
  /// une tablette se liraient mal. Dans la carte du bas, la largeur est celle
  /// de la carte, que le hero borne déjà à ses marges.
  static const double _segmentWidth = 120;

  @override
  Widget build(BuildContext context) {
    if (options.length < 2) return const SizedBox.shrink();
    final bool known = options.any(
      (MapColorModeOption<T> o) => o.value == value,
    );
    final Widget segmented = PdlSegmented<T>(
      value: known ? value : options.first.value,
      onChanged: onChanged,
      // Quatre libellés de longueurs inégales : à parts égales, « Revêtement »
      // se coupait en plein mot. Resserrés aussi, pour tenir à 130 % de texte
      // sur 360 pt de large.
      fitLabels: options.length > 2,
      dense: options.length > 2,
      segments: <PdlSegment<T>>[
        for (final MapColorModeOption<T> option in options)
          PdlSegment<T>(
            key: option.key,
            value: option.value,
            label: option.label,
          ),
      ],
    );
    return Semantics(
      label: semanticLabel,
      container: true,
      child: overMap
          ? segmented
          : Align(
              alignment: AlignmentDirectional.centerStart,
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: _segmentWidth * options.length,
                ),
                child: SizedBox(width: double.infinity, child: segmented),
              ),
            ),
    );
  }
}

/// L'interrupteur **unique** Pente | Revêtement | Météo | Difficulté d'une carte de
/// parcours (ledger `MOB-105`) : il colore la carte encastrée, son plein écran
/// et le profil — le pendant mobile des `ColorModeControls` du site. La carte
/// encastrée ne se manipule pas : il se pose sous elle ; en plein écran, le
/// même interrupteur, sur le même état, se pose dans le tiroir « Profil »
/// (`traceMapBottomLayer`, [overMap]).
///
/// [modes] vient de `routeColorModes`, [value] de `resolveRouteColorBy`. Avec
/// un seul mode proposé — la pente —, il n'y a rien à choisir : rien ne se
/// rend.
///
/// [onRoutes] posé — la vue « Tous » d'une sortie à plusieurs groupes (ledger
/// `MOB-245`, comme `WEB-310` au site) —, un segment « Parcours » distinct
/// ouvre l'interrupteur, avant les [modes] : la couleur des couches, quand
/// la pente y est un calque. [value] `null` le choisit ; [layered] ne
/// renomme alors plus la pente.
class RouteColorModeSwitch extends StatelessWidget {
  const RouteColorModeSwitch({
    super.key,
    required this.modes,
    required this.value,
    required this.onChanged,
    this.onRoutes,
    this.semanticLabel,
    this.overMap = false,
    this.layered = false,
  });

  final List<RouteColorBy> modes;

  /// Le mode choisi ; `null` : le segment « Parcours » ([onRoutes]).
  final RouteColorBy? value;
  final ValueChanged<RouteColorBy> onChanged;

  /// Le choix du segment « Parcours », qu'il ajoute en tête ; `null` : pas
  /// de segment « Parcours » distinct.
  final VoidCallback? onRoutes;

  /// Ce que l'interrupteur colore, pour les lecteurs d'écran, déjà traduit.
  /// `null` : « le profil et le tracé ».
  final String? semanticLabel;

  /// Vrai dans la carte du bas du plein écran : voir
  /// [MapColorModeSwitch.overMap].
  final bool overMap;

  /// Vrai sur une carte à une couleur par parcours : le premier mode s'y
  /// appelle « Parcours », pas « Pente » (docs/LEDGER_*.md MOB-224).
  final bool layered;

  /// La clé du segment « Parcours », celle du site (`'routes'`).
  static const String routesMode = 'routes';

  @override
  Widget build(BuildContext context) {
    final VoidCallback? routes = onRoutes;
    return MapColorModeSwitch<RouteColorBy?>(
      options: <MapColorModeOption<RouteColorBy?>>[
        if (routes != null)
          MapColorModeOption<RouteColorBy?>(
            key: keys.routeDetail.colorByMode(routesMode),
            value: null,
            label: 'rides.routeSection.title'.tr(),
          ),
        for (final RouteColorBy mode in modes)
          MapColorModeOption<RouteColorBy?>(
            key: keys.routeDetail.colorByMode(mode.name),
            value: mode,
            label: layered && routes == null && mode == RouteColorBy.grade
                ? 'rides.routeSection.title'.tr()
                : _label(mode),
          ),
      ],
      value: value,
      onChanged: (RouteColorBy? v) => v == null ? routes?.call() : onChanged(v),
      semanticLabel: semanticLabel ?? 'routes.surfaceDetail.colorBy'.tr(),
      overMap: overMap,
    );
  }

  static String _label(RouteColorBy mode) => switch (mode) {
    RouteColorBy.grade => 'routes.surfaceDetail.grade'.tr(),
    RouteColorBy.surface => 'routes.surfaceDetail.surface'.tr(),
    RouteColorBy.wind => 'rides.weather.mapMode'.tr(),
    RouteColorBy.difficulty => 'rides.weather.difficultyMode'.tr(),
  };
}
