import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/utils/rebuild_all.dart';

/// Ce que lit `'clé'.tr()` : une valeur globale, à laquelle rien ne s'abonne.
String _language = 'fr';

class _Label extends StatelessWidget {
  const _Label();

  @override
  Widget build(BuildContext context) => Text(_language);
}

class _Counter extends StatefulWidget {
  const _Counter();

  @override
  State<_Counter> createState() => _CounterState();
}

class _CounterState extends State<_Counter> {
  int taps = 0;

  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: () => setState(() => taps++),
    child: Text('$taps $_language'),
  );
}

/// Après un changement de langue, tout l'arbre se reconstruit, `const`
/// compris, sans perdre d'état (ledger `MOB-175`).
void main() {
  testWidgets('un widget const relit la langue, l’état reste', (
    WidgetTester tester,
  ) async {
    _language = 'fr';
    await tester.pumpWidget(
      const Directionality(
        textDirection: TextDirection.ltr,
        child: Column(children: <Widget>[_Label(), _Counter()]),
      ),
    );
    await tester.tap(find.text('0 fr'));
    await tester.pump();
    expect(find.text('1 fr'), findsOneWidget);

    _language = 'en';
    await tester.pump();
    // Rien ne s'est abonné : l'ancienne langue reste.
    expect(find.text('fr'), findsOneWidget);

    rebuildAllBelow(tester.element(find.byType(Directionality)));
    await tester.pump();
    expect(find.text('en'), findsOneWidget);
    expect(find.text('1 en'), findsOneWidget);
  });
}
