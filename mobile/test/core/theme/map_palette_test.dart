import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';

/// La palette des tracés de carte (ledger `BRAND-12`).
void main() {
  const MapPalette light = MapPalette.light;
  const MapPalette dark = MapPalette.dark;

  test('of() choisit la palette du ton', () {
    expect(identical(MapPalette.of(MapTone.light), light), isTrue);
    expect(identical(MapPalette.of(MapTone.dark), dark), isTrue);
  });

  test('toneOfBrightness lit la luminosité', () {
    expect(toneOfBrightness(Brightness.dark), MapTone.dark);
    expect(toneOfBrightness(Brightness.light), MapTone.light);
  });

  group('chaleur (docs/LEDGER_*.md API-216)', () {
    test('les paliers fixes du contrat, les mêmes dans les deux tons', () {
      for (final MapPalette p in <MapPalette>[light, dark]) {
        expect(
          <int>[for (final (int rides, _) in p.heatStops) rides],
          <int>[1, 2, 5, 10, 20],
        );
        expect(
          <double>{for (final (_, Color color) in p.heatStops) color.a},
          <double>{1},
        );
      }
      expect(light.heatStops.first.$2, const Color(0xFFF76707));
      expect(dark.heatStops.last.$2, const Color(0xFFFFFFFF));
    });

    test('le trait s’élargit avec le zoom et avec le nombre de sorties', () {
      double zoom = -1;
      for (final (double z, double min, double max) in MapStroke.heatStops) {
        expect(z, greaterThan(zoom));
        expect(max, greaterThan(min));
        zoom = z;
      }
      expect(MapStroke.heatCasing, greaterThan(0));
    });
  });

  group('slopeColor', () {
    test('le neutre pour une pente inconnue seulement', () {
      expect(light.slopeColor(null), light.slopeNeutral);
      expect(dark.slopeColor(null), dark.slopeNeutral);
      expect(light.slopeColor(0), light.slopeStops.first.$2);
    });

    test('la couleur du vent dans le dos en descente, pleine à −3 %', () {
      expect(light.slopeColor(-3), light.wind(RelativeWind.tail));
      expect(light.slopeColor(-9), light.wind(RelativeWind.tail));
      expect(light.slopeColor(-1.5), isNot(light.slopeStops.first.$2));
    });

    test('la couleur du palier sur un palier, la dernière au-delà', () {
      final List<(double, Color)> s = light.slopeStops;
      for (final (double, Color) stop in s) {
        expect(light.slopeColor(stop.$1), stop.$2);
      }
      expect(light.slopeColor(0.1), s.first.$2);
      expect(light.slopeColor(40), s.last.$2);
    });

    test('la couleur de la même pente équivalente en mode Difficulté', () {
      for (final MapPalette p in <MapPalette>[light, dark]) {
        for (final double g in <double>[
          -6,
          -1.5,
          0,
          0.4,
          2,
          5.3,
          7.9,
          10,
          15,
        ]) {
          expect(p.slopeColor(g), p.difficultyColor(g), reason: '$g');
        }
      }
      expect(light.slopeColor(6), isNot(light.slopeStops[1].$2));
      expect(light.slopeColor(6), isNot(light.slopeStops[2].$2));
    });

    test('suit le ton', () {
      expect(dark.slopeColor(8), dark.slopeStops[2].$2);
    });
  });

  group('multiTrackStroke', () {
    test('parcourt la palette dans l\'ordre, en plein', () {
      final int n = light.multiTrack.length;
      expect(light.multiTrackStroke(0), (
        color: light.multiTrack[0],
        dashed: false,
      ));
      expect(light.multiTrackStroke(n - 1).dashed, isFalse);
    });

    test('reboucle en tireté après la dernière couleur', () {
      final int n = light.multiTrack.length;
      expect(light.multiTrackStroke(n), (
        color: light.multiTrack[0],
        dashed: true,
      ));
      expect(light.multiTrackStroke(n + 2).color, light.multiTrack[2]);
      expect(dark.multiTrack.length, n);
    });

    test('alterne un tour plein et un tour tireté', () {
      final int n = light.multiTrack.length;
      expect(light.multiTrackStroke(2 * n - 1).dashed, isTrue);
      expect(light.multiTrackStroke(2 * n), (
        color: light.multiTrack[0],
        dashed: false,
      ));
      expect(light.multiTrackStroke(3 * n - 1).dashed, isFalse);
      expect(light.multiTrackStroke(3 * n), (
        color: light.multiTrack[0],
        dashed: true,
      ));
    });
  });

  group('palette générée', () {
    test('revêtement et vent couvrent tout le contrat', () {
      for (final MapPalette p in <MapPalette>[light, dark]) {
        for (final TrackSurface s in TrackSurface.$valuesDefined) {
          expect(p.surface(s), isA<Color>());
        }
        for (final RelativeWind w in RelativeWind.$valuesDefined) {
          expect(p.wind(w), isA<Color>());
        }
      }
    });

    test('une valeur inconnue se lit UNKNOWN / CROSS', () {
      expect(
        light.surface(TrackSurface.$unknown),
        light.surface(TrackSurface.unknown),
      );
      expect(dark.wind(RelativeWind.$unknown), dark.wind(RelativeWind.cross));
    });

    test('la géométrie du contrat', () {
      expect(MapStroke.track.width, 6);
      expect(MapStroke.track.casing, 2);
      expect(MapStroke.trackMini.width, 3);
      expect(MapStroke.trackMuted.dash, (2.0, 1.5));
      expect(MapStroke.massStops.first, (6.0, 1.0));
    });
  });
}
