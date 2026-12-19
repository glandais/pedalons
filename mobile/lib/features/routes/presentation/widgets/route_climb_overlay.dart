import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart' show ClimbCategory;
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../../domain/route_climbs.dart';
import '../../domain/shown_route.dart';
import '../../domain/track_key.dart';
import '../../providers/route_climb_layer_provider.dart';
import 'climb_detail_sheet.dart';
import 'route_climbs_section.dart' show climbCategoryLabel;
import 'trace_legend.dart' show TraceLayerOption;

/// Ce que la couche « Cols et montées » pose sur une carte (ledger `MOB-264`,
/// `MOB-266`) : le liseré de chaque montée, sa pastille au sommet, et la case
/// de la légende du plein écran.
///
/// Partagé par la carte d'un parcours (`RouteMap`) et celle d'une sortie
/// (`RideGroupsMap`) : les états de couche et de montée ouverte sont ceux de
/// la [TrackKey] du parcours, donc les mêmes que sur sa fiche.
@immutable
class RouteClimbOverlay {
  const RouteClimbOverlay({
    required this.refs,
    required this.tracks,
    required this.markers,
    required this.layerOn,
    required this.open,
  });

  /// Rien : aucune montée sur la carte.
  static const RouteClimbOverlay none = RouteClimbOverlay(
    refs: <RouteClimbRef>[],
    tracks: <PdlMapTrack>[],
    markers: <PdlMapMarker>[],
    layerOn: false,
    open: null,
  );

  /// Le préfixe de l'id d'une pastille de sommet.
  static const String markerPrefix = 'climb:';

  /// Les montées du parcours, toutes pistes confondues.
  final List<RouteClimbRef> refs;

  /// Les liserés à dessiner **sous** le tracé : toutes les montées case
  /// cochée, sinon la seule montée dont la feuille est ouverte.
  final List<PdlMapTrack> tracks;

  /// Les pastilles des sommets des montées dessinées.
  final List<PdlMapMarker> markers;

  /// La case de la légende est cochée.
  final bool layerOn;

  /// La montée dont la feuille est ouverte (à partir de 1).
  final int? open;

  /// Le numéro d'une pastille (`climb:3`), `null` pour toute autre id.
  static int? markerNumber(String id) => id.startsWith(markerPrefix)
      ? int.tryParse(id.substring(markerPrefix.length))
      : null;

  /// Le numéro d'un liseré (`climb-3`), `null` pour toute autre id.
  static int? trackNumber(String id) =>
      id.startsWith('climb-') ? int.tryParse(id.substring(6)) : null;

  /// La case « Cols et montées (N) » de la légende du plein écran ; `null`
  /// sans montée.
  TraceLayerOption? legendOption(WidgetRef ref, TrackKey key) {
    if (refs.isEmpty) return null;
    return TraceLayerOption(
      id: 'climbs',
      label: 'routes.climbLayer'.tr(args: <String>['${refs.length}']),
      value: layerOn,
      checkboxKey: keys.routeDetail.climbLayerToggle,
      onChanged: (bool on) =>
          ref.read(routeClimbLayerProvider(key).notifier).state = on,
    );
  }
}

/// Les montées de [route] à dessiner : relues à chaque `build` de la carte
/// qui les porte — la vignette, puis le plein écran, qui en est une autre
/// instance. [localOpen] est la montée ouverte d'une carte sans [trackKey].
RouteClimbOverlay watchRouteClimbOverlay(
  BuildContext context,
  WidgetRef ref, {
  required ShownRoute route,
  required TrackKey? trackKey,
  required MapPalette palette,
  int? localOpen,
}) {
  final List<RouteClimbRef> refs = routeClimbRefs(route.tracks);
  if (refs.isEmpty) return RouteClimbOverlay.none;
  // Dessinée case cochée ou non (docs/LEDGER_*.md MOB-264).
  final int? open = trackKey == null
      ? localOpen
      : ref.watch(routeOpenClimbProvider(trackKey));
  final bool layerOn =
      trackKey != null && ref.watch(routeClimbLayerProvider(trackKey));
  final List<PdlMapTrack> tracks = <PdlMapTrack>[];
  final List<PdlMapMarker> markers = <PdlMapMarker>[];
  for (final RouteClimbRef r in refs) {
    if (!layerOn && r.number != open) continue;
    final List<List<double>> points = climbLine(
      route.tracks[r.trackIndex],
      r.climb,
    );
    if (points.length < 2) continue;
    final bool selected = r.number == open;
    tracks.add(
      PdlMapTrack(
        id: 'climb-${r.number}',
        lines: _linesOf(points),
        color: selected ? palette.climbSelected : palette.climb,
        stroke: selected ? PdlTrackStroke.climbSelected : PdlTrackStroke.climb,
      ),
    );
    markers.add(_climbMarker(context, r, points.last));
  }
  return RouteClimbOverlay(
    refs: refs,
    tracks: tracks,
    markers: markers,
    layerOn: layerOn,
    open: open,
  );
}

/// Ouvre le détail de la montée [number] : avec un [fitController] (le plein
/// écran), la caméra se cadre d'abord sur elle, au-dessus de la feuille ; la
/// montée reste dessinée tant que la feuille est ouverte. Sans [trackKey],
/// [onLocalOpen] et [onLocalClose] disent à l'appelant quelle montée dessiner.
Future<void> openRouteClimbOnMap(
  BuildContext context,
  WidgetRef ref, {
  required ShownRoute route,
  required TrackKey? trackKey,
  required int number,
  PdlMapController? fitController,
  VoidCallback? onLocalOpen,
  VoidCallback? onLocalClose,
}) async {
  final List<RouteClimbRef> refs = routeClimbRefs(route.tracks);
  final int? open = trackKey == null
      ? null
      : ref.read(routeOpenClimbProvider(trackKey));
  if (number < 1 || number > refs.length || open != null) return;
  final RouteClimbRef r = refs[number - 1];
  if (fitController != null) {
    final PdlMapBox? box = PdlMapBox.ofPoints(<PdlMapPoint>[
      for (final List<double> p in climbLine(
        route.tracks[r.trackIndex],
        r.climb,
      ))
        if (p.length >= 2) PdlMapPoint(lon: p[0], lat: p[1]),
    ]);
    final Size size = MediaQuery.sizeOf(context);
    if (box != null) {
      await fitController.fitBox(
        box,
        viewSize: size,
        padding: EdgeInsets.fromLTRB(50, 50, 50, size.height / 2),
      );
    }
  }
  if (!context.mounted) return;
  if (trackKey != null) {
    await showClimbDetail(
      context,
      route: route,
      number: number,
      trackKey: trackKey,
    );
    return;
  }
  onLocalOpen?.call();
  await showClimbDetail(context, route: route, number: number);
  onLocalClose?.call();
}

/// Une ligne par montée, la même `List` d'un `build` à l'autre.
final Expando<List<List<List<double>>>> _lineSets =
    Expando<List<List<List<double>>>>('climbLines');

List<List<List<double>>> _linesOf(List<List<double>> points) =>
    _lineSets[points] ??= <List<List<double>>>[points];

/// La pastille du sommet : la catégorie, aux couleurs du badge, ou le numéro
/// de la montée quand elle n'en a pas.
PdlMapMarker _climbMarker(
  BuildContext context,
  RouteClimbRef r,
  List<double> summit,
) {
  final PdlColors c = context.pdl;
  final ClimbCategory category = ClimbCategory.fromJson(r.climb.category ?? '');
  final bool ranked = r.climb.category != null;
  final String name =
      r.climb.name ??
      'routes.climbNumber'.tr(
        namedArgs: <String, String>{'index': '${r.number}'},
      );
  return PdlMapMarker(
    id: '${RouteClimbOverlay.markerPrefix}${r.number}',
    lon: summit[0],
    lat: summit[1],
    size: Size(
      ranked ? PdlMetrics.thumbSm : PdlMetrics.thumbSm / 2,
      PdlMetrics.tapTarget / 2,
    ),
    alignment: Alignment.bottomCenter,
    semanticLabel: 'routes.climbDetail.mapMarker'.tr(
      namedArgs: <String, String>{'name': name},
    ),
    // Le texte agrandi par l'accessibilité rétrécit au lieu de déborder ; la
    // cible tactile, elle, est élargie à 44 dp par `PdlMapMarkerTarget`.
    child: FittedBox(
      child: PdlBadge(
        label: ranked ? climbCategoryLabel(r.climb.category) : '${r.number}',
        tone: category.tone(c),
        filled: true,
        size: PdlBadgeSize.lg,
      ),
    ),
  );
}
