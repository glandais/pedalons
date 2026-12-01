import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/pdl/map/pdl_map_image.dart';
import 'package:pedalons/core/pdl/map/pdl_route_arrow.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';

/// Les images que la carte dessine sont vérifiées avant d'être mémorisées : sur
/// Android, un rendu lancé pendant qu'une seconde carte crée sa surface revient
/// vide (debug) ou plein de pixels quelconques (release), et le plein écran
/// montrait alors un carré de texture étrangère à la place de chaque chevron.
void main() {
  const int size = 8;
  const ui.Color ink = ui.Color(0xFFFFFFFF);
  final List<PdlPixelProbe> probes = <PdlPixelProbe>[(x: 4, y: 4, color: ink)];

  /// Une image de [size] de côté, transparente sauf le pixel (4, 4).
  ByteData expected() {
    final ByteData d = ByteData(size * size * 4);
    final int at = (4 * size + 4) * 4;
    for (int i = 0; i < 4; i++) {
      d.setUint8(at + i, 255);
    }
    return d;
  }

  bool matches(ByteData d) =>
      pdlMapPixelsMatch(d, size, size, pdlImageCorners(size, size), probes);

  test('le rendu attendu passe', () => expect(matches(expected()), isTrue));

  test('un rendu vide est refusé', () {
    expect(matches(ByteData(size * size * 4)), isFalse);
  });

  test('des pixels quelconques sont refusés', () {
    final ByteData noise = ByteData(size * size * 4);
    for (int i = 0; i < noise.lengthInBytes; i++) {
      noise.setUint8(i, (i * 37 + 11) % 256);
    }
    expect(matches(noise), isFalse);
  });

  test('un coin encré est refusé', () {
    final ByteData d = expected()..setUint8(3, 255);
    expect(matches(d), isFalse);
  });

  test('un rendu tronqué est refusé', () {
    expect(matches(ByteData(16)), isFalse);
  });

  testWidgets('un rendu qui ne passe jamais rend null, et n\'est pas gardé', (
    WidgetTester t,
  ) async {
    pdlClearMapPngCache();
    int draws = 0;
    ui.Picture blank() {
      draws++;
      final ui.PictureRecorder recorder = ui.PictureRecorder();
      ui.Canvas(recorder);
      return recorder.endRecording();
    }

    final Uint8List? png = await t.runAsync<Uint8List?>(
      () => pdlCheckedMapPng(
        cacheKey: 'blank',
        draw: blank,
        width: size,
        height: size,
        transparent: pdlImageCorners(size, size),
        probes: probes,
      ),
    );
    expect(png, isNull);
    expect(draws, greaterThan(1));

    // La pose suivante retente.
    final int before = draws;
    await t.runAsync<Uint8List?>(
      () => pdlCheckedMapPng(
        cacheKey: 'blank',
        draw: blank,
        width: size,
        height: size,
        transparent: pdlImageCorners(size, size),
        probes: probes,
      ),
    );
    expect(draws, greaterThan(before));
  });

  testWidgets('le chevron passe, et sort en PNG mémorisé', (
    WidgetTester t,
  ) async {
    pdlClearMapPngCache();
    Future<Uint8List?> arrow() => pdlRouteArrowPng(
      fill: MapPalette.light.arrowFill,
      rim: MapPalette.light.arrowRim,
    );
    final Uint8List? png = await t.runAsync<Uint8List?>(arrow);
    expect(png, isNotNull);
    // La signature PNG.
    expect(png!.sublist(0, 4), <int>[0x89, 0x50, 0x4E, 0x47]);
    expect(identical(await t.runAsync<Uint8List?>(arrow), png), isTrue);
  });
}
