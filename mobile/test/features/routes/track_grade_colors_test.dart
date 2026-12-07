import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/material.dart';
import 'package:pedalons/core/pdl/elevation/elevation_samples.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/features/routes/domain/route_color_mode.dart';
import 'package:pedalons/features/routes/domain/route_elevation_builder.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';
import 'package:pedalons/features/routes/domain/track_slope_colors.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';

/// La pente d'un parcours comme au site (ledger `MOB-222`) : la pente lissée sur
/// tout le tracé, plats et descentes compris, sur la carte comme sur le profil.

/// Une piste G3DM plein nord : un sommet tous les [step] mètres, `M` repartant
/// de zéro, une pente (en %) par segment.
TrackDto track(List<double> grades, {double step = 1000, double lat = 45}) {
  double elevation = 100;
  return TrackDto(
    line: GeoJsonLineString(
      type: GeoJsonLineStringTypeType.lineString,
      coordinates: <List<double>>[
        <double>[5, lat, elevation, 0],
        for (int i = 0; i < grades.length; i++)
          <double>[
            5,
            lat + (i + 1) * step / 111195,
            elevation += grades[i] * step / 100,
            (i + 1) * step,
          ],
      ],
    ),
    climbs: const <ClimbDto>[],
  );
}

void main() {
  const MapPalette light = MapPalette.light;

  group('gradeSegmentColors', () {
    test('une couleur par segment, plats et descentes compris', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(<double>[0, 6, 6, -4]),
      ];
      expect(gradeSegmentColors(tracks, palette: light), <Color>[
        light.slopeStops.first.$2,
        light.slopeColor(6),
        light.slopeColor(6),
        light.wind(RelativeWind.tail),
      ]);
    });

    test('lissée à ±150 m, comme au site', () {
      // 6 % sur 1 km puis −4 % sur 1 km, un sommet tous les 100 m : les mêmes
      // extrêmes que `mapUtils.test.ts`, et un raccord progressif au sommet.
      final List<Color> colors = gradeSegmentColors(<TrackDto>[
        track(<double>[
          for (int i = 0; i < 20; i++) i < 10 ? 6 : -4,
        ], step: 100),
      ], palette: light);
      expect(colors.first, light.slopeColor(6));
      expect(colors.last, light.slopeColor(-4));
      expect(colors[9], isNot(light.slopeColor(6)));
      expect(colors[9], isNot(light.slopeColor(-4)));
    });

    test('les montées détectées n\'y changent rien', () {
      final TrackDto flat = track(<double>[0, 0]);
      final TrackDto climbing = flat.copyWith(
        climbs: const <ClimbDto>[
          ClimbDto(
            startDistance: 0,
            endDistance: 2000,
            elevationGain: 100,
            averageGradient: 9,
            maxGradient: 9,
            parts: <ClimbPartDto>[],
          ),
        ],
      );
      expect(
        gradeSegmentColors(<TrackDto>[climbing], palette: light),
        gradeSegmentColors(<TrackDto>[flat], palette: light),
      );
    });

    test('sans altitude : le bleu neutre', () {
      const TrackDto noElevation = TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            <double>[5, 45],
            <double>[5, 45.01],
          ],
        ),
        climbs: <ClimbDto>[],
      );
      expect(
        gradeSegmentColors(<TrackDto>[noElevation], palette: light),
        <Color>[light.slopeNeutral],
      );
    });

    test('mémorisées par liste de pistes et par palette', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(<double>[0, 5, 0]),
      ];
      final List<Color> dark = gradeSegmentColors(
        tracks,
        palette: MapPalette.dark,
      );
      expect(
        gradeSegmentColors(tracks, palette: light),
        same(gradeSegmentColors(tracks, palette: light)),
      );
      expect(gradeSegmentColors(tracks, palette: MapPalette.dark), same(dark));
      expect(dark, isNot(gradeSegmentColors(tracks, palette: light)));
    });

    test('autant de couleurs que de segments', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(List<double>.filled(7, 1)),
        track(List<double>.filled(3, 1), lat: 46),
      ];
      expect(
        gradeSegmentColors(tracks, palette: light),
        hasLength(segmentCount(tracks.map((TrackDto t) => t.line.coordinates))),
      );
    });
  });

  group('gradeBars', () {
    test('chaque barre prend la pente moyenne de ce qu\'elle couvre', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(<double>[0, 0, 6, 6, 6, -2, -2, 0, 0, 0]),
      ];
      final ElevationSamples samples = elevationSamplesFromLines(
        tracks.map((TrackDto t) => t.line.coordinates),
        targetBars: 10,
      )!;
      final GradeBars bars = gradeBars(samples, tracks, palette: light);

      expect(bars.grades, hasLength(10));
      expect(bars.grades[0], closeTo(0, 1e-6));
      expect(bars.grades[3], closeTo(6, 1e-6));
      expect(bars.grades[6], closeTo(-2, 1e-6));
      expect(bars.colors[3], light.slopeColor(6));
      expect(bars.colors[6], light.slopeColor(-2));
    });

    test('le pont entre deux pistes reste neutre', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(<double>[5, 5]),
        track(<double>[5, 5], lat: 46),
      ];
      final ElevationSamples samples = elevationSamplesFromLines(
        tracks.map((TrackDto t) => t.line.coordinates),
        targetBars: 5,
      )!;
      final GradeBars bars = gradeBars(samples, tracks, palette: light);
      expect(bars.grades[2], isNull);
      expect(bars.colors[2], light.slopeNeutral);
    });
  });

  group('les modes de l\'interrupteur', () {
    test('la pente toujours, le revêtement et Météo s\'ils sont là', () {
      expect(routeColorModes(surfaces: false, wind: false), <RouteColorBy>[
        RouteColorBy.grade,
      ]);
      expect(routeColorModes(surfaces: true, wind: true), <RouteColorBy>[
        RouteColorBy.grade,
        RouteColorBy.surface,
        RouteColorBy.wind,
        RouteColorBy.difficulty,
      ]);
    });

    test('Difficulté accompagne Météo, sauf sur une carte à couches', () {
      expect(
        routeColorModes(surfaces: false, wind: true, layered: true),
        <RouteColorBy>[RouteColorBy.grade, RouteColorBy.wind],
      );
      expect(
        routeColorModes(surfaces: true, wind: false),
        isNot(contains(RouteColorBy.difficulty)),
      );
    });

    test('Météo et Difficulté lisent le vent du leg', () {
      expect(RouteColorBy.wind.usesWind, isTrue);
      expect(RouteColorBy.difficulty.usesWind, isTrue);
      expect(RouteColorBy.grade.usesWind, isFalse);
      expect(RouteColorBy.surface.usesWind, isFalse);
      expect(windColoringOf(RouteColorBy.wind), WindColoring.wind);
      expect(windColoringOf(RouteColorBy.difficulty), WindColoring.difficulty);
      expect(windColoringOf(RouteColorBy.grade), isNull);
    });

    test('une Difficulté devenue indisponible se lit comme la pente', () {
      expect(
        resolveRouteColorBy(RouteColorBy.difficulty, <RouteColorBy>[
          RouteColorBy.grade,
          RouteColorBy.wind,
        ]),
        RouteColorBy.grade,
      );
    });

    test('un mode indisponible retombe sur la pente', () {
      final List<RouteColorBy> modes = routeColorModes(
        surfaces: true,
        wind: false,
      );
      expect(resolveRouteColorBy(RouteColorBy.wind, modes), RouteColorBy.grade);
      expect(
        resolveRouteColorBy(RouteColorBy.surface, modes),
        RouteColorBy.surface,
      );
    });

    test('le profil suit Pente | Revêtement, et reste en pente en Météo', () {
      expect(profileColorBy(RouteColorBy.wind), RouteColorBy.grade);
      expect(profileColorBy(RouteColorBy.difficulty), RouteColorBy.grade);
      expect(profileColorBy(RouteColorBy.surface), RouteColorBy.surface);
      expect(profileColorBy(RouteColorBy.grade), RouteColorBy.grade);
    });
  });
}
