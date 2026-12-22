import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../dev/support/gallery_fonts.dart';
import '../../support/frame_counter.dart';
import '../../support/localization.dart';
import 'trip_page_harness.dart';

/// Ledger `MOB-20` — captures de la page d'un voyage à plusieurs positions de
/// défilement, pour comparer un avant et un après à l'octet (`diff -r`).
///
/// Ignoré tant que `TRIP_CAPTURE_DIR` n'est pas posée :
///
/// ```bash
/// TRIP_CAPTURE_DIR=$PWD/.dart_tool/mob20/avant/voyage \
///   flutter test test/features/trips/trip_page_capture_test.dart
/// ```
///
/// Ni la carte native ni le moteur du téléphone : le rendu de `flutter test`.
final String? _captureDir = Platform.environment['TRIP_CAPTURE_DIR'];

const double _pixelRatio = 2;

void main() {
  final bool skip = _captureDir == null || _captureDir!.isEmpty;

  setUpAll(() async {
    if (skip) return;
    await loadTestTranslations();
    await loadGalleryFonts();
  });
  setUp(() => TripMap.debugSkipNativeMap = true);
  tearDown(() => TripMap.debugSkipNativeMap = false);

  for (final Brightness brightness in Brightness.values) {
    for (final Size size in const <Size>[Size(402, 874), Size(800, 1100)]) {
      for (final (String view, String? slug, bool empty)
          in const <(String, String?, bool)>[
            ('tous', null, false),
            ('etape', 'etape-2', false),
            ('fil-vide', null, true),
          ]) {
        final String name = '$view-${size.width.round()}-${brightness.name}';
        testWidgets('capture $name', (WidgetTester tester) async {
          SharedPreferences.setMockInitialValues(<String, Object>{});
          final GlobalKey boundary = GlobalKey();
          debugDisableShadows = false;
          try {
            await pumpFiveStageTrip(
              tester,
              prefs: await SharedPreferences.getInstance(),
              stageSlug: slug,
              emptyThread: empty,
              brightness: brightness,
              size: size,
              pixelRatio: _pixelRatio,
              wrap: (Widget app) => RepaintBoundary(key: boundary, child: app),
            );
            final ScrollPosition position = pagePosition(tester);
            // 333.3 : une position fractionnaire, comme sous le doigt.
            for (final double at in <double>[
              0,
              333.3,
              900,
              2000,
              position.maxScrollExtent,
            ]) {
              if (at > position.maxScrollExtent) continue;
              position.jumpTo(at);
              await settleTripPage(tester);
              final RenderRepaintBoundary render =
                  boundary.currentContext!.findRenderObject()!
                      as RenderRepaintBoundary;
              final String label = at == position.maxScrollExtent
                  ? 'fin'
                  : '${at.round()}';
              await tester.runAsync(() async {
                final ui.Image image = await render.toImage(
                  pixelRatio: _pixelRatio,
                );
                final ByteData? bytes = await image.toByteData(
                  format: ui.ImageByteFormat.png,
                );
                image.dispose();
                final File file = File('${_captureDir!}/$name-$label.png');
                await file.parent.create(recursive: true);
                await file.writeAsBytes(bytes!.buffer.asUint8List());
              });
            }
          } finally {
            debugDisableShadows = true;
          }
        }, skip: skip);
      }
    }
  }
}
