import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/profile/presentation/widgets/confirm_sheet.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// Les deux boutons d'une confirmation : côte à côte, ou l'un sous l'autre
/// quand le libellé de l'action serait coupé (ledger `MOB-220`).
void main() {
  setUpAll(loadTestTranslations);

  Future<(Rect, Rect)> open(
    WidgetTester tester,
    String label, {
    String? cancelLabel,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Builder(
          builder: (BuildContext context) => TextButton(
            onPressed: () => confirmDestructive(
              context,
              title: 'Titre',
              message: 'Message',
              confirmLabel: label,
              cancelLabel: cancelLabel,
            ),
            child: const Text('ouvrir'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('ouvrir'));
    await tester.pumpAndSettle();
    return (
      tester.getRect(find.text(cancelLabel ?? 'Annuler')),
      tester.getRect(find.byKey(keys.profile.confirmDestructiveButton)),
    );
  }

  testWidgets('un libellé court tient à côté d\'« Annuler »', (
    WidgetTester tester,
  ) async {
    final (Rect cancel, Rect confirm) = await open(tester, 'OK');
    expect(confirm.center.dy, cancel.center.dy);
    expect(confirm.left, greaterThan(cancel.right));
  });

  testWidgets('un libellé long prend toute la largeur, au-dessus', (
    WidgetTester tester,
  ) async {
    final (Rect cancel, Rect confirm) = await open(
      tester,
      'Supprimer définitivement',
    );
    expect(confirm.bottom, lessThan(cancel.top));
    expect(confirm.width, greaterThan(300));
  });

  testWidgets('cancelLabel remplace « Annuler » (MOB-206)', (
    WidgetTester tester,
  ) async {
    await open(tester, 'Annuler le voyage', cancelLabel: 'Garder le voyage');
    expect(find.text('Garder le voyage'), findsOneWidget);
    expect(find.text('Annuler'), findsNothing);
  });

  testWidgets('sans cancelLabel, « Annuler » reste', (
    WidgetTester tester,
  ) async {
    await open(tester, 'Supprimer');
    expect(find.text('Annuler'), findsOneWidget);
  });

  testWidgets('un libellé de fermeture trop long passe aussi l\'un sous '
      'l\'autre (MOB-206)', (WidgetTester tester) async {
    final (Rect cancel, Rect confirm) = await open(
      tester,
      'OK',
      cancelLabel: 'Garder cette très longue publication',
    );
    expect(confirm.bottom, lessThan(cancel.top));
  });
}
