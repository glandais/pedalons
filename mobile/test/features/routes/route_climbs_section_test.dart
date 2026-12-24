import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/routes/domain/route_climbs.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_climbs_section.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'two_track_route.dart';

/// S13/S25 — une montée porte le nom du waypoint posé à son sommet
/// (`ClimbDto.name`, docs/LEDGER_*.md API-10) ; sans lui, « Montée N ».
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(loadTestTranslations);

  ClimbDto climb({String? name, String? category = 'CAT4'}) => ClimbDto(
    startDistance: 1000,
    endDistance: 3000,
    elevationGain: 150,
    averageGradient: 7.5,
    maxGradient: 10.2,
    category: category,
    parts: const <ClimbPartDto>[],
    name: name,
  );

  Future<void> pumpRefs(WidgetTester tester, List<RouteClimbRef> refs) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: SingleChildScrollView(child: RouteClimbsSection(refs: refs)),
          ),
        ),
      ),
    );
    await tester.pump();
  }

  Future<void> pumpSection(WidgetTester tester, List<ClimbDto> climbs) =>
      pumpRefs(tester, <RouteClimbRef>[
        for (int i = 0; i < climbs.length; i++)
          RouteClimbRef(number: i + 1, trackIndex: 0, climb: climbs[i]),
      ]);

  testWidgets('les km se comptent depuis le départ du parcours (MOB-265)', (
    WidgetTester tester,
  ) async {
    await pumpRefs(tester, routeClimbRefs(twoTracks()));
    expect(find.textContaining(kTwoTrackClimbRange), findsOneWidget);
  });

  testWidgets('une montée nommée rend son nom, les autres leur numéro', (
    WidgetTester tester,
  ) async {
    await pumpSection(tester, <ClimbDto>[
      climb(name: 'Col du Glandon'),
      climb(),
    ]);

    expect(find.text('Col du Glandon'), findsOneWidget);
    expect(find.text('Montée 1'), findsNothing);
    expect(find.text('Montée 2'), findsOneWidget);
  });

  // docs/LEDGER_*.md API-338 — sans catégorie, la montée reste, sans badge.
  testWidgets('une montée sans catégorie est listée sans badge', (
    WidgetTester tester,
  ) async {
    await pumpSection(tester, <ClimbDto>[climb(category: null)]);

    expect(find.text('Montée 1'), findsOneWidget);
    expect(find.byType(PdlBadge), findsNothing);
  });

  // docs/LEDGER_*.md MOB-45 — « Cols et montées (1) » pour une seule montée.
  testWidgets('le titre est au singulier pour une seule montée', (
    WidgetTester tester,
  ) async {
    await pumpSection(tester, <ClimbDto>[climb()]);
    expect(find.textContaining('Col ou montée (1)'), findsOneWidget);
    expect(find.textContaining('Cols et montées'), findsNothing);
  });

  testWidgets('le titre est au pluriel à partir de deux montées', (
    WidgetTester tester,
  ) async {
    await pumpSection(tester, <ClimbDto>[climb(), climb()]);
    expect(find.textContaining('Cols et montées (2)'), findsOneWidget);
  });
}
