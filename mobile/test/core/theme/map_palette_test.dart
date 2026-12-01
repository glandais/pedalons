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

  group('slopeColor', () {
    test('le neutre pour une pente nulle', () {
      expect(light.slopeColor(0), light.slopeNeutral);
      expect(dark.slopeColor(0), dark.slopeNeutral);
    });

    test('le dernier palier qui ne dépasse pas la pente', () {
      final List<(double, Color)> s = light.slopeStops;
      expect(light.slopeColor(0.4), s[0].$2);
      expect(light.slopeColor(4), s[1].$2);
      expect(light.slopeColor(7.9), s[1].$2);
      expect(light.slopeColor(12), s[3].$2);
      expect(light.slopeColor(40), s.last.$2);
    });

    test('une descente reste sur le premier palier', () {
      expect(light.slopeColor(-6), light.slopeStops.first.$2);
    });

    test('suit le ton', () {
      expect(dark.slopeColor(9), dark.slopeStops[2].$2);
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
