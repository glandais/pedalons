import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

import '../../support/frame_counter.dart';

/// Ledger `MOB-20` — une image qui charge scintille : ce scintillement ne
/// doit repeindre ni l'habillage posé sur l'image ni le texte de la carte.
void main() {
  Future<FrameCount> tenFrames(WidgetTester tester, Widget media) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Center(
            child: SizedBox(
              width: 360,
              child: RepaintBoundary(
                child: PdlCard(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[media, const Text('Titre')],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));
    // Sans cache disque ni réseau sous `flutter test`, l'image ne vient pas.
    expect(find.byType(PdlSkeleton), findsOneWidget);
    final FrameCount count = await countFrames(tester, () async {
      for (int i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
    });
    expect(find.byType(PdlSkeleton), findsOneWidget);
    // Démonté avant la fin : le scintillement ne s'arrête jamais.
    await tester.pumpWidget(const SizedBox());
    return count;
  }

  for (final (String name, Widget media, int texts, int paints)
      in <(String, Widget, int, int)>[
        (
          'une photo en bandeau',
          const PdlCardMedia(
            tone: PdlMediaTone.ride,
            imageUrl: 'https://images.example/photo.png',
            overlay: Center(child: Text('Demain')),
          ),
          2,
          20,
        ),
        (
          'la carte d\'un tracé en bandeau',
          const PdlCardMedia(
            tone: PdlMediaTone.ride,
            imageUrl: 'https://images.example/carte.png',
            mapExtent: Size(0.5, 0.3),
            overlay: Center(child: Text('Demain')),
          ),
          2,
          20,
        ),
        (
          'une vignette carrée',
          const PdlThumb(imageUrl: 'https://images.example/vignette.png'),
          1,
          10,
        ),
      ]) {
    testWidgets('$name en chargement', (WidgetTester tester) async {
      final FrameCount count = await tenFrames(tester, media);
      expect(count.visibleTexts, texts);
      expect(count.textPaints, paints, reason: count.describeTexts);
    });
  }
}
