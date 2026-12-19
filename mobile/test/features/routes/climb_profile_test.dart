import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/domain/climb_sections.dart';
import 'package:pedalons/features/routes/presentation/widgets/climb_profile.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';

/// Le profil d'une montée par tranches (docs/LEDGER_*.md MOB-264) : les
/// pourcentages de T1 écrits, une tranche étroite sans texte, le lecteur
/// d'écran qui lit les tranches.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  // T1 : S = 10 000, E = 12 000.
  const List<ClimbSection> t1 = <ClimbSection>[
    ClimbSection(from: 10000, to: 10200, grade: 4.8),
    ClimbSection(from: 10200, to: 11100, grade: 7.5),
    ClimbSection(from: 11100, to: 12000, grade: 6.1111),
  ];
  final List<ClimbElevationPoint> points = <ClimbElevationPoint>[
    (m: 10000, z: 500),
    (m: 10200, z: 510),
    (m: 11100, z: 577),
    (m: 12000, z: 632),
  ];

  Future<void> pump(
    WidgetTester tester, {
    List<ClimbSection> sections = t1,
    List<ClimbElevationPoint>? elevation,
    List<SteepRamp> ramps = const <SteepRamp>[],
    Brightness brightness = Brightness.light,
    double width = 360,
    double offset = 0,
  }) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
        child: MaterialApp(
          theme: PedalonsTheme.build(brightness),
          home: Scaffold(
            body: Center(
              child: SizedBox(
                width: width,
                child: ClimbProfile(
                  start: 10000,
                  end: 12000,
                  points: elevation ?? points,
                  sections: sections,
                  ramps: ramps,
                  offset: offset,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  testWidgets('T1 : trois tranches, lues « 5 % », « 8 % », « 6 % »', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pump(tester);

    final String label = tester
        .getSemantics(find.byKey(keys.routeDetail.climbProfile))
        .label;
    expect(label, contains('5 %'));
    expect(label, contains('8 %'));
    expect(label, contains('6 %'));
    expect(label.split(', '), hasLength(3));
    expect(label, startsWith('De 10,0'));
    expect(tester.takeException(), isNull);
    handle.dispose();
  });

  testWidgets('le décalage de la piste ne touche que les km écrits (MOB-265)', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pump(tester, offset: 5000);
    expect(
      tester.getSemantics(find.byKey(keys.routeDetail.climbProfile)).label,
      startsWith('De 15,0'),
    );
    final ClimbProfilePainter painter =
        tester
                .widget<CustomPaint>(
                  find.descendant(
                    of: find.byKey(keys.routeDetail.climbProfile),
                    matching: find.byType(CustomPaint),
                  ),
                )
                .painter!
            as ClimbProfilePainter;
    expect(painter.footLabel, startsWith('15,0'));
    expect(painter.topLabel, startsWith('17,0'));
    expect(painter.start, 10000);
    handle.dispose();
  });

  test('une tranche de moins de 28 dp ne porte pas son pourcentage', () {
    // 2 000 m sur 300 dp : 28 dp = 187 m.
    final List<ClimbSection> narrow = <ClimbSection>[
      const ClimbSection(from: 10000, to: 10150, grade: 4),
      const ClimbSection(from: 10150, to: 12000, grade: 7),
    ];
    final List<ClimbSection> shown = ClimbProfile.labelled(
      narrow,
      10000,
      12000,
      300,
    );
    expect(shown, <ClimbSection>[narrow[1]]);
    // La même tranche, sur un écran assez large, l'écrit.
    expect(ClimbProfile.labelled(narrow, 10000, 12000, 400), <ClimbSection>[
      narrow[0],
      narrow[1],
    ]);
  });

  test('l\'arrondi écrit : moitiés vers le haut, -0 écrit 0', () {
    TestWidgetsFlutterBinding.ensureInitialized();
    expect(ClimbProfile.gradeLabel(7.5), '8 %');
    expect(ClimbProfile.gradeLabel(-0.4), '0 %');
    expect(ClimbProfile.gradeLabel(-2.5), '\u22122 %');
  });

  for (final Brightness brightness in Brightness.values) {
    testWidgets('se dessine avec ses passages raides ($brightness)', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        brightness: brightness,
        ramps: const <SteepRamp>[
          SteepRamp(start: 10500, end: 10650, maxGrade: 12, at: 10575),
        ],
      );
      expect(find.byKey(keys.routeDetail.climbProfile), findsOneWidget);
      expect(
        tester.getSize(find.byKey(keys.routeDetail.climbProfile)).height,
        160,
      );
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('sans altitude, le profil se reconstruit des tranches', (
    WidgetTester tester,
  ) async {
    await pump(tester, elevation: const <ClimbElevationPoint>[]);
    expect(tester.takeException(), isNull);
    expect(find.byKey(keys.routeDetail.climbProfile), findsOneWidget);
  });

  test('climbElevationPoints : sans altitude, vide', () {
    expect(
      climbElevationPoints(
        <List<double>>[
          <double>[5, 45, 0, 0],
          <double>[5, 45.1],
        ],
        0,
        100,
      ),
      isEmpty,
    );
    final List<ClimbElevationPoint> pts = climbElevationPoints(
      <List<double>>[
        <double>[5, 45, 100, 0],
        <double>[5, 45.01, 200, 1000],
      ],
      250,
      750,
    );
    expect(pts.first, (m: 250, z: 125));
    expect(pts.last, (m: 750, z: 175));
  });
}
