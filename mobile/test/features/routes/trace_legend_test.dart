import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/domain/route_color_mode.dart';
import 'package:pedalons/features/routes/domain/route_elevation_builder.dart';
import 'package:pedalons/features/routes/domain/route_wind.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/domain/trace_legend.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';
import 'package:pedalons/features/routes/presentation/widgets/trace_legend.dart';
import 'package:pedalons/features/routes/presentation/widgets/trace_profile.dart';
import 'package:pedalons/keys.dart';

import '../../dev/support/gallery_fonts.dart';
import '../../support/localization.dart';
import '../rides/ride_fixtures.dart';
import 'route_fixtures.dart';

/// La légende unique des tracés (ledger `MOB-223`), les valeurs du site
/// (`frontend/src/lib/traceLegend.test.ts`).
void main() {
  setUpAll(() async {
    await loadTestTranslations();
    // Les vraies polices : celle des tests est bien plus large qu'Inter, et
    // l'écart entre les repères se mesure.
    await loadGalleryFonts();
  });

  group('traceLegendOf', () {
    // 30 km plein nord sur le plat ; la prévision s'arrête à 15 km.
    final ShownRoute route = fixtureRouteDetail(
      tracks: <TrackDto>[
        TrackDto(
          line: GeoJsonLineString(
            type: GeoJsonLineStringTypeType.lineString,
            coordinates: <List<double>>[
              for (int i = 0; i <= 30; i++)
                <double>[5, 45 + i * 0.009, 300, i * 1000.0],
            ],
          ),
          climbs: const <ClimbDto>[],
        ),
      ],
    ).shown;
    final WeatherLegDto full = fixtureWindLeg();
    final WeatherLegDto cut = full.copyWith(
      checkpoints: <WeatherCheckpointDto>[
        full.checkpoints[0],
        full.checkpoints[1],
        full.checkpoints[2].copyWith(weather: null),
        full.checkpoints[3].copyWith(weather: null),
      ],
    );

    for (final RouteColorBy mode in <RouteColorBy>[
      RouteColorBy.wind,
      RouteColorBy.difficulty,
    ]) {
      test('${mode.name} : « Vent inconnu » quand la prévision manque en '
          'route (ledger `WEB-247`)', () {
        final WindLegend legend =
            traceLegendOf(mode, route, windLeg: cut) as WindLegend;
        expect(legend.unknownWind, isTrue);
        expect(legend.coloring, windColoringOf(mode));
        expect(
          (traceLegendOf(mode, route, windLeg: full) as WindLegend).unknownWind,
          isFalse,
        );
      });
    }

    test('l\'échantillon suit le tracé : la rampe du vent ou de la pente', () {
      expect(
        windColoringRamp(WindColoring.wind, MapPalette.light),
        windRampColors(MapPalette.light),
      );
      expect(
        windColoringRamp(WindColoring.difficulty, MapPalette.dark),
        slopeRampColors(MapPalette.dark),
      );
    });
  });

  group('rampes', () {
    test('la pente va de −3 à 18 %, bornée', () {
      expect(slopeRampPosition(-10), 0);
      expect(slopeRampPosition(-3), 0);
      expect(slopeRampPosition(7.5), 0.5);
      expect(slopeRampPosition(18), 1);
      expect(slopeRampPosition(30), 1);
    });

    test('le vent va du dos à la face', () {
      expect(windRampPosition(1), 0);
      expect(windRampPosition(0), 0.5);
      expect(windRampPosition(-1), 1);
    });

    test('les couleurs sont celles du tracé, bouts compris', () {
      for (final MapPalette p in <MapPalette>[
        MapPalette.light,
        MapPalette.dark,
      ]) {
        expect(slopeRampColors(p), hasLength(43));
        expect(slopeRampColors(p).first, p.slopeColor(-3));
        expect(slopeRampColors(p).last, p.slopeColor(18));
        expect(windRampColors(p), hasLength(21));
        expect(windRampColors(p).first, p.wind(RelativeWind.tail));
        expect(windRampColors(p)[10], p.wind(RelativeWind.cross));
        expect(windRampColors(p).last, p.wind(RelativeWind.head));
      }
    });
  });

  Future<void> pump(
    WidgetTester tester,
    Widget child, {
    double textScale = 1,
  }) async {
    await tester.binding.setSurfaceSize(const Size(360, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      ProviderScope(
        overrides: [unitSystemProvider.overrideWithValue(UnitSystem.metric)],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: MediaQuery(
            data: MediaQueryData(
              size: const Size(360, 800),
              textScaler: TextScaler.linear(textScale),
            ),
            child: Scaffold(
              body: Padding(padding: const EdgeInsets.all(16), child: child),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
  }

  const TrackDto surfaced = TrackDto(
    line: GeoJsonLineString(
      type: GeoJsonLineStringTypeType.lineString,
      coordinates: <List<double>>[
        <double>[5, 45, 200, 0],
        <double>[5.01, 45.01, 230, 1400],
        <double>[5.02, 45.02, 230, 2800],
      ],
    ),
    climbs: <ClimbDto>[],
    surfaceState: 'READY',
    surfaces: <SurfaceSpanDto>[
      SurfaceSpanDto(from: 0, to: 1400, surface: TrackSurface.paved),
      SurfaceSpanDto(from: 1400, to: 2800, surface: TrackSurface.unknown),
    ],
  );

  testWidgets('revêtement : une entrée par classe présente, l\'inconnu en '
      'tiretés, sans pourcentage, et le crédit OpenStreetMap', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      const TraceLegend(
        content: SurfaceLegend(<TrackDto>[surfaced]),
        tone: MapTone.dark,
      ),
    );
    final List<PdlColorTrack> swatches = tester
        .widgetList<PdlColorTrack>(find.byType(PdlColorTrack))
        .toList();
    // Au ton du fond, pas à celui du thème.
    expect(swatches.map((PdlColorTrack s) => s.color), <Color>[
      MapPalette.dark.surface(TrackSurface.paved),
      MapPalette.dark.surface(TrackSurface.unknown),
    ]);
    expect(swatches.map((PdlColorTrack s) => s.dashed), <bool>[false, true]);
    expect(find.text('Asphalte'), findsOneWidget);
    expect(find.text('Inconnu'), findsOneWidget);
    expect(find.textContaining('%'), findsNothing);
    expect(
      tester.getSize(find.byKey(keys.routeDetail.legendSurfaceCredit)).height,
      greaterThanOrEqualTo(44),
    );
  });

  testWidgets('revêtement : les niveaux de trafic et leur mention', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      TraceLegend(
        content: SurfaceLegend(<TrackDto>[
          surfaced.copyWith(
            surfaces: const <SurfaceSpanDto>[
              SurfaceSpanDto(
                from: 0,
                to: 2800,
                surface: TrackSurface.paved,
                traffic: 'HEAVY',
              ),
            ],
          ),
        ]),
        tone: MapTone.light,
      ),
    );
    expect(
      tester.widget<PdlColorTrack>(find.byType(PdlColorTrack)).color,
      MapPalette.light.traffic(TrackTraffic.heavy),
    );
    expect(find.text('Asphalte, trafic dense'), findsOneWidget);
    expect(
      find.text(
        "Trafic estimé d'après le type de route, et non mesuré sur place.",
      ),
      findsOneWidget,
    );
  });

  testWidgets('retouche : les trois traits et leurs mots', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      const TraceLegend(content: RetouchLegend(), tone: MapTone.light),
    );
    expect(find.text('Gardé'), findsOneWidget);
    expect(find.text('Nouveau tronçon'), findsOneWidget);
    expect(find.text('Tracé actuel'), findsOneWidget);
    expect(find.byType(PdlColorRamp), findsNothing);
  });

  /// Les repères écrits sous la rampe ne se touchent pas.
  void expectTicksApart(WidgetTester tester) {
    final List<Rect> ticks = <Rect>[
      for (final Element e
          in find
              .descendant(
                of: find.byType(PdlColorRamp),
                matching: find.byType(Text),
              )
              .evaluate())
        tester.getRect(find.byWidget(e.widget)),
    ]..sort((Rect a, Rect b) => a.left.compareTo(b.left));
    expect(ticks.length, greaterThan(2));
    for (int i = 1; i < ticks.length; i++) {
      expect(ticks[i].left, greaterThanOrEqualTo(ticks[i - 1].right));
    }
  }

  final ElevationSamples samples = elevationSamplesFromLines(
    const <List<List<double>>>[
      <List<double>>[
        <double>[5, 45, 200, 0],
        <double>[5, 45.09, 300, 10000],
      ],
    ],
  )!;

  for (final RouteColorBy mode in <RouteColorBy>[
    RouteColorBy.grade,
    RouteColorBy.difficulty,
  ]) {
    testWidgets('échelle ${mode.name} sur un petit écran, à 130 % de texte : '
        'les repères restent séparés', (WidgetTester tester) async {
      final ValueNotifier<double?> cursor = ValueNotifier<double?>(null);
      addTearDown(cursor.dispose);
      await pump(
        tester,
        TraceScale(
          content: mode == RouteColorBy.grade
              ? const GradeLegend()
              : WindLegend(fixtureLeg(), coloring: WindColoring.difficulty),
          samples: samples,
          cursor: cursor,
        ),
        textScale: 1.3,
      );
      expect(tester.takeException(), isNull);
      // La barre colorée occupe toute la rampe.
      expect(
        tester.getSize(find.byKey(PdlColorRamp.barKey)).width,
        tester.getSize(find.byType(PdlColorRamp)).width,
      );
      expectTicksApart(tester);
    });
  }

  testWidgets('le profil en Revêtement n\'a pas d\'échelle', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      TraceProfile(
        samples: AsyncValue<ElevationSamples?>.data(samples),
        mode: RouteColorBy.surface,
        surfaces: List<TrackClass?>.filled(
          samples.bars.length,
          TrackClass.paved,
        ),
        onRetry: () {},
      ),
    );
    expect(find.byType(PdlElevationProfile), findsOneWidget);
    expect(find.byKey(keys.routeDetail.traceScale), findsNothing);
  });
}
