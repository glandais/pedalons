import 'package:material_ui/material_ui.dart';

import '../../../../core/geo/polyline_index.dart';
import '../../../../core/pdl/pdl.dart';
import '../../domain/shown_route.dart';

/// Un tracé du profil et l'abscisse où il y commence, en mètres.
typedef DrawerTrace = ({double start, ShownRoute route});

/// Relie le réticule du profil du tiroir à la carte plein écran d'une sortie
/// ou d'un voyage, comme `RouteMap` : une distance poussée à la source du
/// marqueur, sans reconstruire l'arbre.
class DrawerCursor extends StatefulWidget {
  const DrawerCursor({super.key, required this.traces, required this.builder});

  /// Les tracés du profil, dans l'ordre : un seul pour un parcours, les étapes
  /// bout à bout pour un voyage. Vide : pas de réticule.
  final List<DrawerTrace> traces;

  final Widget Function(
    PdlMapController controller,
    ValueNotifier<double?>? cursor,
  )
  builder;

  @override
  State<DrawerCursor> createState() => _DrawerCursorState();
}

class _DrawerCursorState extends State<DrawerCursor> {
  final PdlMapController _controller = PdlMapController();
  ValueNotifier<double?>? _cursor;
  List<({double start, PolylineIndex index})> _indexes =
      const <({double start, PolylineIndex index})>[];

  @override
  void initState() {
    super.initState();
    _follow();
  }

  @override
  void didUpdateWidget(DrawerCursor oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_same(oldWidget.traces, widget.traces)) _follow();
  }

  /// Un [ShownRoute] est mémorisé par DTO : l'identité suffit.
  static bool _same(List<DrawerTrace> a, List<DrawerTrace> b) {
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (a[i].start != b[i].start || !identical(a[i].route, b[i].route)) {
        return false;
      }
    }
    return true;
  }

  void _follow() {
    final ValueNotifier<double?>? old = _cursor;
    _indexes = <({double start, PolylineIndex index})>[
      for (final DrawerTrace t in widget.traces)
        (start: t.start, index: PolylineIndex.fromLineStrings(t.route.lines)),
    ];
    _cursor = _indexes.isEmpty
        ? null
        : (ValueNotifier<double?>(null)..addListener(_push));
    // L'ancien est encore écouté par le profil jusqu'à la fin de ce `build`, et
    // son réticule désigne un point d'un autre tracé.
    if (old != null) {
      WidgetsBinding.instance.addPostFrameCallback((Duration _) {
        old.dispose();
        if (mounted) _push();
      });
    }
  }

  void _push() => _controller.setCursor(_positionOf(_cursor?.value));

  PdlMapPoint? _positionOf(double? meters) {
    if (meters == null) return null;
    for (final ({double start, PolylineIndex index}) t in _indexes.reversed) {
      if (meters < t.start) continue;
      final double own = meters - t.start;
      // Au-delà de son tracé : l'étape suivante manque, il n'y a rien à pointer.
      // Un mètre de marge, la distance du profil étant arrondie en chemin.
      if (own > t.index.totalDistance + 1) return null;
      final LngLat? p = t.index.positionAt(own);
      return p == null ? null : PdlMapPoint(lon: p.lng, lat: p.lat);
    }
    return null;
  }

  @override
  void dispose() {
    _cursor?.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.builder(_controller, _cursor);
}
