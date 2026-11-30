import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/pdl/map/pdl_hillshade_placement.dart';

({String id, String type}) l(String id, String type) => (id: id, type: type);

void main() {
  group('hillshadeBelowLayerId (BRAND-12)', () {
    test("l'ancre présente l'emporte", () {
      expect(
        hillshadeBelowLayerId(<({String id, String type})>[
          l('bg', 'background'),
          l('slot', 'background'),
          l('road', 'line'),
        ], anchor: 'slot'),
        'slot',
      );
    });

    test("ancre absente du style : première couche non-aplat", () {
      expect(
        hillshadeBelowLayerId(<({String id, String type})>[
          l('bg', 'background'),
          l('road', 'line'),
        ], anchor: 'gone'),
        'road',
      );
    });

    test('style IGN sans ancre : la première couche non-aplat', () {
      expect(
        hillshadeBelowLayerId(<({String id, String type})>[
          l('fond', 'background'),
          l('forêt', 'fill'),
          l('oro - courbe et cuvette maitresse', 'line'),
          l('noms', 'symbol'),
        ]),
        'oro - courbe et cuvette maitresse',
      );
    });

    test('raster seul : au sommet', () {
      expect(
        hillshadeBelowLayerId(<({String id, String type})>[
          l('raster', 'raster'),
        ]),
        isNull,
      );
    });

    test("raster puis couche de l'appli : sous celle-ci", () {
      expect(
        hillshadeBelowLayerId(<({String id, String type})>[
          l('raster', 'raster'),
          l('pdl-track-a', 'line'),
        ]),
        'pdl-track-a',
      );
    });

    test("selfId et les autres ombrages sont ignorés", () {
      expect(
        hillshadeBelowLayerId(<({String id, String type})>[
          l('raster', 'raster'),
          l('me', 'hillshade'),
          l('other', 'hillshade'),
        ], selfId: 'me'),
        isNull,
      );
      expect(
        hillshadeBelowLayerId(
          <({String id, String type})>[l('me', 'hillshade'), l('road', 'line')],
          anchor: 'me',
          selfId: 'me',
        ),
        'road',
      );
    });
  });
}
