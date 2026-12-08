import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/pdl/pdl_map_picture.dart';

/// L'emprise que dessine le serveur : le carré fait
/// max(2 × largeur, 3,5 × hauteur) du tracé.
Size extentOf(double w, double h) {
  final double side = math.max(2 * w, kMaxMapRatio * h);
  return Size(w / side, h / side);
}

void main() {
  final Map<String, Size> extents = <String, Size>{
    'nord-sud': extentOf(100, 512),
    'rond': extentOf(512, 480),
    'est-ouest': extentOf(512, 60),
  };

  void expectWhole(Size box, Size extent, {required bool overlay}) {
    final Rect picture = mapPictureRect(box, extent, overlay: overlay);
    final Rect tracks = Rect.fromCenter(
      center: picture.center,
      width: picture.width * extent.width,
      height: picture.height * extent.height,
    );
    final Rect bounds = Offset.zero & box;
    // La carte va jusqu'aux bords, et aucun bout de tracé ne sort.
    expect(
      picture.inflate(0.001).expandToInclude(bounds),
      picture.inflate(0.001),
    );
    expect(
      bounds.inflate(0.001).expandToInclude(tracks),
      bounds.inflate(0.001),
    );
    if (overlay) {
      expect(tracks.overlaps(const Rect.fromLTWH(16, 16, 56, 72)), isFalse);
    }
  }

  for (final MapEntry<String, Size> e in extents.entries) {
    test('${e.key} : entier dans chaque boîte, sans bande vide', () {
      for (final Size box in const <Size>[
        Size(56, 56),
        Size(80, 80),
        Size(328, 160),
        Size(398, 208),
        Size(560, 160),
      ]) {
        expectWhole(box, e.value, overlay: false);
      }
    });

    test('${e.key} : à l\'écart de la boîte du jour', () {
      for (final Size box in const <Size>[
        Size(328, 160),
        Size(328, 208),
        Size(398, 160),
        Size(398, 208),
        Size(560, 160),
        Size(800, 229),
      ]) {
        expectWhole(box, e.value, overlay: true);
      }
    });
  }
}
