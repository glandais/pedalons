import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/domain/shown_route.dart';
import 'package:pedalons/features/routes/presentation/widgets/climb_detail_sheet.dart';
import 'package:pedalons/features/routes/presentation/widgets/climb_profile.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'route_fixtures.dart';

/// Le détail d'une montée (docs/LEDGER_*.md MOB-264) : en-tête, profil par
/// tranches, chiffres, revêtement de la seule montée, « ← Montées ».
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  ClimbPartDto part(int from, int to, num grade) => ClimbPartDto(
    startDistance: from,
    endDistance: to,
    elevationGain: (grade * (to - from) / 100).round(),
    grade: grade,
  );

  // Un point tous les 50 m de 0 à 3 000 m ; 6 % entre 1 000 et 2 000 m.
  TrackDto track({List<SurfaceSpanDto>? spans, String? name = 'Col du Test'}) {
    double z = 300;
    final List<List<double>> coordinates = <List<double>>[];
    for (int i = 0; i <= 60; i++) {
      final double m = i * 50.0;
      if (i > 0) z += (m > 1000 && m <= 2000 ? 6 : 0) * 50 / 100;
      coordinates.add(<double>[5 + m / 78000, 45, z, m]);
    }
    return TrackDto(
      line: GeoJsonLineString(
        type: GeoJsonLineStringTypeType.lineString,
        coordinates: coordinates,
      ),
      climbs: <ClimbDto>[
        ClimbDto(
          startDistance: 1000,
          endDistance: 2000,
          elevationGain: 60,
          averageGradient: 6,
          maxGradient: 8.5,
          category: 'CAT3',
          name: name,
          parts: <ClimbPartDto>[part(1000, 1500, 5), part(1500, 2000, 7)],
        ),
      ],
      surfaceState: spans == null ? null : 'READY',
      surfaces: spans,
    );
  }

  Future<ShownRoute> open(
    WidgetTester tester,
    TrackDto t, {
    int number = 1,
    VoidCallback? onClosed,
    List<TrackDto> before = const <TrackDto>[],
  }) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final ShownRoute route = fixtureRouteDetail(
      tracks: <TrackDto>[...before, t],
    ).shown;
    await tester.binding.setSurfaceSize(const Size(400, 2000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      ProviderScope(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Builder(
            builder: (BuildContext context) => Scaffold(
              body: TextButton(
                onPressed: () => showClimbDetail(
                  context,
                  route: route,
                  number: number,
                  onClosed: onClosed,
                ),
                child: const Text('ouvrir'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('ouvrir'));
    await tester.pumpAndSettle();
    await tester.pump();
    return route;
  }

  testWidgets('le contenu : en-tête, profil, chiffres et revêtement', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      track(
        spans: const <SurfaceSpanDto>[
          SurfaceSpanDto(from: 0, to: 1500, surface: TrackSurface.paved),
          SurfaceSpanDto(from: 1500, to: 3000, surface: TrackSurface.gravel),
        ],
      ),
    );

    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    expect(find.text('Montées'), findsOneWidget);
    expect(find.text('Col du Test'), findsOneWidget);
    expect(find.text('CAT. 3'), findsOneWidget);
    expect(find.text('Profil de la montée'), findsOneWidget);
    expect(find.byKey(keys.routeDetail.climbProfile), findsOneWidget);
    expect(
      find.textContaining('Pente moyenne de chaque tranche'),
      findsOneWidget,
    );
    // Les chiffres : longueur, pente moyenne, maximale, altitude pied/sommet.
    expect(find.text('Longueur'), findsOneWidget);
    expect(find.text('Altitude au pied'), findsOneWidget);
    expect(find.text('Altitude au sommet'), findsOneWidget);
    expect(find.text('moy.'), findsOneWidget);
    expect(find.text('max.'), findsOneWidget);
    // Le revêtement de la seule montée : 500 m d'asphalte, 500 m de gravier.
    await tester.scrollUntilVisible(
      find.byKey(keys.routeDetail.surfaceSection),
      200,
      scrollable: find.descendant(
        of: find.byKey(keys.routeDetail.climbDetailSheet),
        matching: find.byType(Scrollable),
      ),
    );
    expect(find.text('Revêtement de la montée'), findsOneWidget);
    expect(find.byKey(keys.routeDetail.surfaceSection), findsOneWidget);
    expect(find.textContaining('50 %'), findsWidgets);
  });

  testWidgets('sans nom, « Montée N »', (WidgetTester tester) async {
    await open(tester, track(name: null));
    expect(find.text('Montée 1'), findsOneWidget);
  });

  testWidgets('le revêtement est absent sans plages', (
    WidgetTester tester,
  ) async {
    await open(tester, track());
    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsOneWidget);
    expect(find.text('Revêtement de la montée'), findsNothing);
    expect(find.byKey(keys.routeDetail.surfaceSection), findsNothing);
  });

  testWidgets('« ← Montées » ferme la feuille et prévient', (
    WidgetTester tester,
  ) async {
    int closed = 0;
    await open(tester, track(), onClosed: () => closed++);

    await tester.tap(find.byKey(keys.routeDetail.climbDetailBack));
    await tester.pumpAndSettle();

    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    expect(closed, 1);
  });

  testWidgets('un numéro hors liste n\'ouvre rien', (
    WidgetTester tester,
  ) async {
    int closed = 0;
    await open(tester, track(), number: 5, onClosed: () => closed++);
    expect(find.byKey(keys.routeDetail.climbDetailSheet), findsNothing);
    expect(closed, 1);
  });

  testWidgets('sur la deuxième piste, chaque km se compte depuis le départ du '
      'parcours (MOB-265)', (WidgetTester tester) async {
    // 5 % de 1 000 à 2 000 m, sauf 16 % de 1 200 à 1 500 m : un passage raide.
    double z = 300;
    final List<List<double>> steep = <List<double>>[];
    for (int i = 0; i <= 60; i++) {
      final double m = i * 50.0;
      if (i > 0 && m > 1000 && m <= 2000) {
        z += (m > 1200 && m <= 1500 ? 16 : 5) * 50 / 100;
      }
      steep.add(<double>[5 + m / 78000, 46, z, m]);
    }
    final TrackDto second = track();
    await open(
      tester,
      second.copyWith(line: second.line.copyWith(coordinates: steep)),
      // 3 km, sans montée, à une centaine de kilomètres de la seconde.
      before: <TrackDto>[track().copyWith(climbs: const <ClimbDto>[])],
    );

    expect(
      find.textContaining(RegExp(r'^du 4,0\skm au 5,0\skm$')),
      findsOneWidget,
    );
    // Le passage raide : vers 1,3 km de sa piste, donc 4,3 du parcours.
    expect(find.textContaining(RegExp(r', à 4,[2-5]\skm$')), findsOneWidget);
    final ClimbProfile profile = tester.widget<ClimbProfile>(
      find.byType(ClimbProfile),
    );
    expect(profile.offset, 3000);
    // Le calcul reste dans le repère de la piste.
    expect(profile.start, 1000);
    expect(profile.points.first.m, 1000);
    expect(profile.sections.first.from, 1000);
  });
}
