import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/pdl/pdl.dart' show PdlMap, PdlMapButton;
import 'package:pedalons/core/theme/pdl_icons.dart' show PdlIcons;

import 'module.dart';

/// The sheet of a map's layers button: the basemaps, then the switches every map shares (ledger
/// `MOB-252`). The same on every map, hence a module of its own.
final class MapLayers extends Module {
  MapLayers(super.$);

  static const Key _contoursSwitch = ValueKey<String>(
    'pdlMapHeroSwitch_contours',
  );

  /// Flips « Courbes de niveau » in the sheet of the map on screen, then closes the sheet.
  Future<void> toggleContours() async {
    // By its icon: its label differs from one map to another (« Choisir le fond de carte » on the
    // blank map, « Fond de carte » on the routes' one).
    final button = find
        .byWidgetPredicate(
          (widget) => widget is PdlMapButton && widget.icon == PdlIcons.layers,
        )
        .hitTestable();
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (button.evaluate().isEmpty) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('no layers button to tap on the map');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
    await $.tester.tap(button.first);
    await $(_contoursSwitch).waitUntilExists();
    await $.tester.ensureVisible(find.byKey(_contoursSwitch));
    await $.pump(const Duration(milliseconds: 300));
    await $(_contoursSwitch).tap();
    await $.tester.tapAt(const Offset(20, 60)); // the barrier above the sheet
    await waitUntilGone(_contoursSwitch);
  }

  /// Waits until the map on screen is given contour lines, or none. The lines themselves are drawn
  /// natively, out of Patrol's sight.
  Future<void> waitUntilContoursAre({required bool shown}) async {
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (true) {
      final maps = $.tester.widgetList<PdlMap>(
        find.byType(PdlMap).hitTestable(),
      );
      if (maps.isNotEmpty && (maps.last.contours != null) == shown) return;
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure(
          maps.isEmpty
              ? 'no map on screen'
              : 'the contour lines never got ${shown ? 'on' : 'off'}',
        );
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }
}
