import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/widgets/plausible_view_insets.dart';

void main() {
  /// Un écran qui montre une SnackBar flottante, le clavier annoncé à [keyboard].
  Future<void> show(WidgetTester tester, double keyboard) async {
    tester.view.viewInsets = FakeViewPadding(
      bottom: keyboard * tester.view.devicePixelRatio,
    );
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        builder: (BuildContext context, Widget? child) =>
            PlausibleViewInsets(child: child!),
        home: Scaffold(
          body: Builder(
            builder: (BuildContext context) => TextButton(
              onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  behavior: SnackBarBehavior.floating,
                  content: Text('Équipe supprimée'),
                ),
              ),
              child: const Text('Supprimer'),
            ),
          ),
        ),
      ),
    );
    tester.widget<TextButton>(find.byType(TextButton)).onPressed!();
    await tester.pumpAndSettle();
  }

  testWidgets('un encart de clavier aberrant laisse sa place à la SnackBar', (
    WidgetTester tester,
  ) async {
    await show(tester, 1e7);

    expect(tester.takeException(), isNull);
    expect(tester.getBottomLeft(find.byType(SnackBar)).dy, 600);
  });

  testWidgets('un vrai clavier la repousse toujours', (
    WidgetTester tester,
  ) async {
    await show(tester, 250);

    expect(tester.takeException(), isNull);
    expect(tester.getBottomLeft(find.byType(SnackBar)).dy, 350);
  });
}
