import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/config/router.dart';

/// Un lien reçu pendant qu'une feuille est ouverte (docs/LEDGER_*.md MOB-146).
void main() {
  testWidgets('le lien ferme la feuille et l\'écran posés devant la page', (
    WidgetTester tester,
  ) async {
    late BuildContext home;
    final GoRouter router = GoRouter(
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext context, _) {
            home = context;
            return const Scaffold(body: Text('accueil'));
          },
          routes: <RouteBase>[
            GoRoute(
              path: Paths.login().substring(1),
              builder: (_, _) => const Scaffold(body: Text('page du lien')),
            ),
          ],
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    showModalBottomSheet<void>(
      context: home,
      useRootNavigator: true,
      builder: (_) => const Text('feuille'),
    );
    await tester.pumpAndSettle();
    expect(find.text('feuille'), findsOneWidget);
    Navigator.of(home, rootNavigator: true).push(
      MaterialPageRoute<void>(
        builder: (_) => const Scaffold(body: Text('fichier reçu')),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('fichier reçu'), findsOneWidget);

    openWithHierarchy(router, Paths.login());
    await tester.pumpAndSettle();

    expect(find.text('feuille'), findsNothing);
    expect(find.text('fichier reçu'), findsNothing);
    expect(find.text('page du lien'), findsOneWidget);
  });
}
