import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/frame_counter.dart';
import '../../support/localization.dart';
import 'trip_page_harness.dart';

/// Ledger `MOB-20` — ce que la page d'un voyage à cinq étapes repeint et
/// reconstruit pendant qu'elle défile : dix pas de 20 points.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);
  setUp(() => TripMap.debugSkipNativeMap = true);
  tearDown(() => TripMap.debugSkipNativeMap = false);

  Future<void> open(
    WidgetTester tester, {
    String? stageSlug,
    bool emptyThread = false,
    double from = 0,
  }) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    await pumpFiveStageTrip(
      tester,
      prefs: await SharedPreferences.getInstance(),
      stageSlug: stageSlug,
      emptyThread: emptyThread,
    );
    pagePosition(tester).jumpTo(from);
    await settleTripPage(tester);
  }

  // (vue, étape, départ du défilement, repeintures de textes)
  for (final (String view, String? slug, double from, int paints)
      in <(String, String?, double, int)>[
        ('« Tous »', null, 300, 210),
        ('« Tous »', null, 900, 220),
        ('« Tous »', null, 2000, 680),
        ('une étape', 'etape-2', 300, 256),
        ('une étape', 'etape-2', 900, 350),
      ]) {
    testWidgets('$view, depuis $from : $paints repeintures de textes, aucune '
        'reconstruction', (WidgetTester tester) async {
      await open(tester, stageSlug: slug, from: from);
      final FrameCount count = await countScroll(tester);
      expect(count.visibleTexts, greaterThan(20));
      expect(count.textPaints, paints, reason: count.describeTexts);
      expect(count.rebuilt, isEmpty);
    });
  }

  // L'icône d'un état vide flotte sans fin. Construite par un
  // `AnimatedBuilder`, elle rendait sale le `LayoutBuilder` du corps du
  // `Scaffold` : toute la page se remettait en place et la barre du haut se
  // repeignait à chaque image, l'icône fût-elle loin sous l'écran.
  testWidgets('au repos, un fil de commentaires vide sous l\'écran', (
    WidgetTester tester,
  ) async {
    await open(tester, emptyThread: true, from: 300);
    final FrameCount count = await countFrames(tester, () async {
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
    });
    expect(count.textPaints, 40, reason: count.describeTexts);
    expect(count.rebuilt, List<Type>.filled(10, AnimatedBuilder));
  });
}
