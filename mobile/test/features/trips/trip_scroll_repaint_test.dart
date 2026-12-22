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

  // (vue, étape, départ du défilement)
  for (final (String view, String? slug, double from)
      in <(String, String?, double)>[
        ('« Tous »', null, 300),
        ('« Tous »', null, 900),
        ('« Tous »', null, 2000),
        ('une étape', 'etape-2', 300),
        ('une étape', 'etape-2', 900),
      ]) {
    testWidgets(
      '$view, depuis $from : ni repeinture d\'un texte déjà à l\'écran, '
      'ni reconstruction',
      (WidgetTester tester) async {
        await open(tester, stageSlug: slug, from: from);
        final FrameCount count = await countScroll(tester);
        expect(count.visibleTexts, greaterThan(20));
        expect(count.textPaints, 0, reason: count.describeTexts);
        expect(count.rebuilt, isEmpty);
      },
    );
  }

  // L'icône d'un état vide flotte sans fin. Construite par un
  // `AnimatedBuilder`, elle rendrait sale le `LayoutBuilder` du corps du
  // `Scaffold` : toute la page se remettrait en place et la barre du haut se
  // repeindrait à chaque image, l'icône fût-elle loin sous l'écran.
  testWidgets(
    'au repos, un fil de commentaires vide sous l\'écran ne coûte rien',
    (WidgetTester tester) async {
      await open(tester, emptyThread: true, from: 300);
      final FrameCount count = await countFrames(tester, () async {
        for (int i = 0; i < 10; i++) {
          await tester.pump(const Duration(milliseconds: 16));
        }
      });
      expect(count.visibleTexts, greaterThan(20));
      expect(count.textPaints, 0, reason: count.describeTexts);
      expect(count.rebuilt, isEmpty);
    },
  );
}
