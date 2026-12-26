import 'dart:io';
import 'dart:ui' as ui;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/adaptive/adaptive.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pdl_colors.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/dev/card_gallery/gallery_images.dart';
import 'package:pedalons/dev/list_gallery/list_sections.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../dev/support/gallery_fonts.dart';
import '../../dev/support/list_gallery_harness.dart';
import '../../features/trips/trip_page_harness.dart';
import '../../support/frame_counter.dart';
import '../../support/localization.dart';

/// Ledger `MOB-20` — l'agenda et ses onglets, un voyage et une planche des
/// surfaces, défilés sous leurs barres, dans les trois variantes du flou et
/// les deux thèmes.
///
/// Ignoré tant que `BLUR_CAPTURE_DIR` n'est pas posée :
///
/// ```bash
/// BLUR_CAPTURE_DIR=$PWD/.dart_tool/mob20/flou \
///   flutter test test/core/pdl/pdl_blur_capture_test.dart
/// ```
///
/// **Le moteur du téléphone n'y est pas** : le partage de `grouped` est un
/// traitement d'Impeller. Ses captures ne disent rien de ses bords ni de sa
/// vitesse, même identiques à celles de `blur`.
final String? _captureDir = Platform.environment['BLUR_CAPTURE_DIR'];

const Size _screen = Size(402, 874);
const double _pixelRatio = 2;

void main() {
  final bool skip = _captureDir == null || _captureDir!.isEmpty;
  final Map<String, ui.Image> images = <String, ui.Image>{};

  setUpAll(() async {
    if (skip) return;
    await loadTestTranslations();
    await loadGalleryFonts();
  });
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    TripMap.debugSkipNativeMap = true;
  });
  tearDown(() {
    PdlBlurVariant.debugOverride = null;
    TripMap.debugSkipNativeMap = false;
    AppFormatters.setDisplayTimezone(null);
  });

  void captureTest(
    String page,
    Future<void> Function(
      WidgetTester tester,
      Brightness brightness,
      Widget Function(Widget app) wrap,
    )
    pump,
  ) {
    for (final Brightness brightness in Brightness.values) {
      for (final PdlBlurVariant variant in PdlBlurVariant.values) {
        final String name = '$page-${brightness.name}-${variant.name}';
        testWidgets('capture $name', (WidgetTester tester) async {
          PdlBlurVariant.debugOverride = variant;
          tester.view.devicePixelRatio = _pixelRatio;
          tester.view.physicalSize = _screen * _pixelRatio;
          addTearDown(tester.view.reset);
          final GlobalKey boundary = GlobalKey();
          debugDisableShadows = false;
          try {
            await pump(
              tester,
              brightness,
              (Widget app) => RepaintBoundary(key: boundary, child: app),
            );
            await _write(tester, boundary, name);
          } finally {
            debugDisableShadows = true;
          }
        }, skip: skip);
      }
    }
  }

  captureTest('agenda', (
    WidgetTester tester,
    Brightness brightness,
    Widget Function(Widget app) wrap,
  ) async {
    await _cacheGalleryImages(tester, images);
    final ListSection agenda = kListSections.firstWhere(
      (ListSection s) => s.id == 'agenda',
    );
    await pumpListCase(
      tester,
      section: agenda,
      item: agenda.cases.firstWhere((ListCase c) => c.id == 'agenda-repos'),
      prefs: await SharedPreferences.getInstance(),
      images: true,
      brightness: brightness,
      wrap: wrap,
      wrapPage: (Widget page) => AdaptiveScaffold(
        selectedIndex: 1,
        onDestinationSelected: (_) {},
        child: page,
      ),
    );
    pagePosition(tester).jumpTo(560);
    await settleList(tester);
    await _precacheImages(tester);
    await settleList(tester);
  });

  captureTest('voyage', (
    WidgetTester tester,
    Brightness brightness,
    Widget Function(Widget app) wrap,
  ) async {
    await pumpFiveStageTrip(
      tester,
      prefs: await SharedPreferences.getInstance(),
      brightness: brightness,
      size: _screen,
      pixelRatio: _pixelRatio,
      wrap: wrap,
    );
    pagePosition(tester).jumpTo(900);
    await settleTripPage(tester);
  });

  captureTest('planche', (
    WidgetTester tester,
    Brightness brightness,
    Widget Function(Widget app) wrap,
  ) async {
    await tester.pumpWidget(
      wrap(
        MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: PedalonsTheme.build(brightness),
          home: const _Sheet(),
        ),
      ),
    );
    await tester.pump();
  });
}

/// Chaque sorte de surface floutée, posée sur des rayures contrastées.
class _Sheet extends StatelessWidget {
  const _Sheet();

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    Widget bar(String label, Color color) => PdlBlurSurface(
      color: color,
      child: SizedBox(
        height: 64,
        width: double.infinity,
        child: Center(
          child: Text(label, style: TextStyle(color: c.text)),
        ),
      ),
    );
    return Scaffold(
      body: CustomPaint(
        painter: const _Stripes(),
        child: PdlBlurGroup(
          sigma: PdlMotion.blurToolbar,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: <Widget>[
              bar('Barre épinglée (overlaySolid)', c.overlaySolid),
              bar('Onglets (overlay)', c.overlay),
              PdlBlurGroup(
                sigma: PdlMotion.blurOverlayButton,
                child: Column(
                  children: <Widget>[
                    PdlAppBar(
                      variant: PdlAppBarVariant.overlay,
                      onBack: () {},
                      backSemanticLabel: 'Retour',
                    ),
                    const SizedBox(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: <Widget>[
                        PdlMapButton(
                          icon: PdlIcons.layers,
                          semanticLabel: 'Calques',
                          onPressed: () {},
                        ),
                        PdlMapButton(
                          icon: PdlIcons.legend,
                          semanticLabel: 'Légende',
                          selected: true,
                          onPressed: () {},
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 24),
                      child: PdlMapFloatingCard(child: Text('Carte flottante')),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Stripes extends CustomPainter {
  const _Stripes();

  @override
  void paint(Canvas canvas, Size size) {
    const double step = 24;
    for (int i = 0; i * step < size.width; i++) {
      canvas.drawRect(
        Rect.fromLTWH(i * step, 0, step, size.height),
        Paint()
          ..color = i.isEven
              ? const Color(0xFFE8590C)
              : const Color(0xFF1C7ED6),
      );
    }
  }

  @override
  bool shouldRepaint(_Stripes oldDelegate) => false;
}

Future<void> _write(
  WidgetTester tester,
  GlobalKey boundary,
  String name,
) async {
  final RenderRepaintBoundary render =
      boundary.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  await tester.runAsync(() async {
    final ui.Image image = await render.toImage(pixelRatio: _pixelRatio);
    final ByteData? bytes = await image.toByteData(
      format: ui.ImageByteFormat.png,
    );
    image.dispose();
    final File file = File('${_captureDir!}/$name.png');
    await file.parent.create(recursive: true);
    await file.writeAsBytes(bytes!.buffer.asUint8List());
  });
}

/// Les images de substitution, dans le cache en mémoire sous la clé de
/// `CachedNetworkImage` (voir `list_gallery_capture_test.dart`).
Future<void> _cacheGalleryImages(
  WidgetTester tester,
  Map<String, ui.Image> images,
) async {
  if (images.isEmpty) {
    await tester.runAsync(() async {
      final Map<String, Uint8List> png = await drawGalleryImages();
      for (final MapEntry<String, Uint8List> e in png.entries) {
        final ui.Codec codec = await ui.instantiateImageCodec(e.value);
        images[e.key] = (await codec.getNextFrame()).image;
      }
    });
  }
  for (final MapEntry<String, ui.Image> e in images.entries) {
    imageCache.putIfAbsent(
      CachedNetworkImageProvider(e.key),
      () => OneFrameImageStreamCompleter(
        SynchronousFuture<ImageInfo>(ImageInfo(image: e.value.clone())),
      ),
    );
  }
}

Future<void> _precacheImages(WidgetTester tester) => tester.runAsync(() async {
  for (final Element e
      in find.byType(Image, skipOffstage: false).evaluate().toList()) {
    await precacheImage((e.widget as Image).image, e);
  }
});
