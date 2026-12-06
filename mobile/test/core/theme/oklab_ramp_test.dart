import 'package:flutter/painting.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/core/theme/oklab.dart';

/// Le port de `windAlignmentColor` et `difficultyColor` du site
/// (`frontend/src/lib/mapPalette.ts`, ledger `WEB-245`, `WEB-247`) : les
/// valeurs hexadécimales viennent des fonctions du site elles-mêmes, elles
/// épinglent la parité à l'octet.
String hex(Color c) =>
    '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';

void main() {
  group('jsRound', () {
    test('arrondit la moitié vers le haut, comme Math.round', () {
      expect(jsRound(-2.5), -2);
      expect(jsRound(2.5), 3);
      expect(jsRound(-0.4), -0.0);
      expect(jsRound(-0.6), -1);
    });
  });

  group('windRampColor, rampe personnalisée', () {
    Color at(double a) => windRampColor(
      a,
      head: const Color(0xFFFF0000),
      cross: const Color(0xFF808080),
      tail: const Color(0xFF00FF00),
    );

    test('les pôles et au-delà', () {
      expect(hex(at(-1)), '#ff0000');
      expect(hex(at(0)), '#808080');
      expect(hex(at(1)), '#00ff00');
      expect(hex(at(3)), '#00ff00');
    });

    test('mélange en OKLab, pas en RGB', () {
      expect(hex(at(-0.5)), '#c66356');
      expect(hex(at(-0.5)), isNot('#c04040'));
      expect(hex(at(-0.52)), hex(at(-0.5)));
      expect(hex(at(-0.6)), '#d25a4b');
      expect(hex(at(0.3)), '#78a674');
    });

    test('arrondit au dixième comme JavaScript : -0,25 donne -0,2', () {
      expect(hex(at(-0.25)), hex(at(-0.2)));
      expect(hex(at(-0.25)), isNot(hex(at(-0.3))));
    });
  });

  group('MapPalette.windAlignmentColor', () {
    final Map<double, String> light = <double, String>{
      -1: '#f76707',
      -0.7: '#c2653a',
      -0.5: '#a06147',
      -0.2: '#6d5852',
      -0.1: '#5b5455',
      0.1: '#475558',
      0.3: '#415e59',
      0.5: '#39685a',
      0.8: '#27765b',
      1: '#087f5b',
    };
    final Map<double, String> dark = <double, String>{
      -1: '#ffa94d',
      -0.7: '#f2b87f',
      -0.5: '#e9c09b',
      -0.2: '#d9cdc2',
      -0.1: '#d4d0ce',
      0.1: '#c3d5d5',
      0.3: '#add6cb',
      0.5: '#95d8c2',
      0.8: '#67d9b3',
      1: '#38d9a9',
    };

    test('ton clair', () {
      light.forEach((double a, String h) {
        expect(hex(MapPalette.light.windAlignmentColor(a)), h, reason: '$a');
      });
    });

    test('ton sombre', () {
      dark.forEach((double a, String h) {
        expect(hex(MapPalette.dark.windAlignmentColor(a)), h, reason: '$a');
      });
    });

    test('une couleur par pas : le même objet', () {
      expect(
        identical(
          MapPalette.light.windAlignmentColor(0.31),
          MapPalette.light.windAlignmentColor(0.34),
        ),
        isTrue,
      );
    });
  });

  group('MapPalette.difficultyColor', () {
    final Map<double, String> light = <double, String>{
      -10: '#087f5b',
      -3: '#087f5b',
      -1.5: '#3d8a42',
      -0.2: '#569220',
      0: '#5c940d',
      1: '#8a8a0d',
      2: '#ad7e0d',
      2.1: '#ad7e0d',
      3: '#cc6f0c',
      4: '#e8590c',
      5.5: '#dc491d',
      6: '#d94321',
      10: '#b7253f',
      15: '#843c8a',
      20: '#5f3dc4',
      30: '#5f3dc4',
    };
    final Map<double, String> dark = <double, String>{
      -10: '#38d9a9',
      -3: '#38d9a9',
      -1.5: '#97e8a6',
      -0.2: '#ccf2a3',
      0: '#d8f5a2',
      1: '#e3ed8d',
      2: '#ede577',
      2.1: '#ede577',
      3: '#f6dd5d',
      4: '#ffd43b',
      5.5: '#ffbc35',
      6: '#ffb433',
      10: '#fd7544',
      15: '#e25fa3',
      20: '#cc5de8',
      30: '#cc5de8',
    };

    test('ton clair', () {
      light.forEach((double g, String h) {
        expect(hex(MapPalette.light.difficultyColor(g)), h, reason: '$g');
      });
    });

    test('ton sombre', () {
      dark.forEach((double g, String h) {
        expect(hex(MapPalette.dark.difficultyColor(g)), h, reason: '$g');
      });
    });

    test('chaque palier donne sa couleur, 30 le dernier', () {
      for (final MapPalette p in <MapPalette>[
        MapPalette.light,
        MapPalette.dark,
      ]) {
        for (final (double, Color) stop in p.slopeStops) {
          expect(p.difficultyColor(stop.$1), stop.$2);
        }
        expect(p.difficultyColor(30), p.slopeStops.last.$2);
      }
    });

    test('2 diffère de 0 et de 4, 2,1 vaut 2', () {
      final MapPalette p = MapPalette.light;
      expect(p.difficultyColor(2), isNot(p.difficultyColor(0)));
      expect(p.difficultyColor(2), isNot(p.difficultyColor(4)));
      expect(p.difficultyColor(2.1), p.difficultyColor(2));
    });

    test('le facile tourne vers le vent dans le dos', () {
      final MapPalette p = MapPalette.light;
      expect(p.difficultyColor(kDifficultyEasyAt), p.wind(RelativeWind.tail));
      expect(p.difficultyColor(-10), p.wind(RelativeWind.tail));
      expect(p.difficultyColor(-1.5), isNot(p.difficultyColor(0)));
    });
  });
}
