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

  // La feuille de `?montee=N` s'ouvre une fois par page : le même lien rouvert
  // après l'avoir fermée la rouvre parce que la page est neuve (ledger
  // `MOB-289`).
  testWidgets('le même lien rouvert monte une page neuve', (
    WidgetTester tester,
  ) async {
    int opened = 0;
    final GoRouter router = GoRouter(
      initialLocation: Paths.teams(),
      routes: <RouteBase>[
        GoRoute(
          path: Paths.teams(),
          builder: (_, _) => const Scaffold(body: Text('équipes')),
        ),
        GoRoute(
          path: Paths.team(':teamSlug'),
          builder: (_, _) => const Scaffold(body: Text('équipe')),
        ),
        GoRoute(
          path: Paths.ride(':teamSlug', ':rideSlug'),
          builder: (_, _) => _CountsOpenings(() => opened++),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    final String link = '${Paths.ride('vc', 'rando')}?montee=2';

    openWithHierarchy(router, link);
    await tester.pumpAndSettle();
    expect(opened, 1);
    openWithHierarchy(router, link);
    await tester.pumpAndSettle();
    expect(opened, 2);
  });
}

class _CountsOpenings extends StatefulWidget {
  const _CountsOpenings(this.onOpen);

  final VoidCallback onOpen;

  @override
  State<_CountsOpenings> createState() => _CountsOpeningsState();
}

class _CountsOpeningsState extends State<_CountsOpenings> {
  @override
  void initState() {
    super.initState();
    widget.onOpen();
  }

  @override
  Widget build(BuildContext context) => const Scaffold(body: Text('sortie'));
}
