import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/config/material_page_builder.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

/// docs/LEDGER_*.md MOB-272 : une route en `builder:` s'ouvrait sans
/// transition ni retour par balayage, `go_router` 18 ne reconnaissant alors pas
/// le `MaterialApp` du SDK. Depuis MOB-149 l'app monte celui de `material_ui`
/// et `go_router` le reconnaît ; la règle « pas de `builder:` » reste, pour que
/// la transition ne dépende jamais de ce que `go_router` infère.
void main() {
  test('aucune route du routeur ne laisse go_router choisir sa page', () {
    final ProviderContainer container = ProviderContainer();
    addTearDown(container.dispose);
    final GoRouter router = container.read(routerProvider);

    int seen = 0;
    void visit(List<RouteBase> routes) {
      for (final RouteBase route in routes) {
        switch (route) {
          case GoRoute():
            seen++;
            expect(route.builder, isNull, reason: route.path);
            expect(
              route.pageBuilder != null || route.redirect != null,
              isTrue,
              reason: route.path,
            );
          case StatefulShellRoute():
            expect(route.builder, isNull);
            expect(route.pageBuilder, isNotNull);
          default:
            fail('route inattendue : $route');
        }
        visit(route.routes);
      }
    }

    visit(router.configuration.routes);
    expect(seen, greaterThan(40));
  });

  testWidgets('une page posée est un MaterialPage, avec la transition du '
      'thème et le retour par balayage', (WidgetTester tester) async {
    final GoRouter router = GoRouter(
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          pageBuilder: materialPage((_, _) => const Scaffold(body: Text('a'))),
        ),
        GoRoute(
          path: '/b/:id',
          pageBuilder: materialPage(
            (_, GoRouterState s) =>
                Scaffold(body: Text('b${s.pathParameters['id']}')),
          ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      MaterialApp.router(
        theme: PedalonsTheme.build(Brightness.light)
            .copyWith(platform: TargetPlatform.iOS),
        routerConfig: router,
      ),
    );
    router.push('/b/1');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    final ModalRoute<dynamic> route = ModalRoute.of(
      tester.element(find.text('b1')),
    )!;
    expect(route.settings, isA<MaterialPage<void>>());
    expect(route.animation!.value, inExclusiveRange(0, 1));
    await tester.pumpAndSettle();

    await tester.dragFrom(const Offset(5, 300), const Offset(600, 0));
    await tester.pumpAndSettle();
    expect(find.text('b1'), findsNothing);
    expect(find.text('a'), findsOneWidget);
  });

  // docs/LEDGER_*.md MOB-282 : un second lien e-mailé ouvert par-dessus le
  // premier laissait à l'écran l'état du premier.
  testWidgets('perQuery : un second lien de la même page repart de zéro, le '
      'même lien garde son état', (WidgetTester tester) async {
    final GoRouter router = GoRouter(
      initialLocation: '/lien?token=a',
      routes: <RouteBase>[
        GoRoute(
          path: '/lien',
          pageBuilder: materialPage(
            perQuery(
              (_, GoRouterState s) =>
                  _ReadOnce(token: s.uri.queryParameters['token']!),
            ),
          ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    await tester.pumpAndSettle();
    expect(find.text('lu : a'), findsOneWidget);

    final State<StatefulWidget> first = tester.state(find.byType(_ReadOnce));
    router.go('/lien?token=a');
    await tester.pumpAndSettle();
    expect(tester.state(find.byType(_ReadOnce)), same(first));

    router.go('/lien?token=b');
    await tester.pumpAndSettle();
    expect(find.text('lu : b'), findsOneWidget);
  });
}

/// Une page qui lit son jeton une seule fois, comme `VerifyEmailPage`.
class _ReadOnce extends StatefulWidget {
  const _ReadOnce({required this.token});

  final String token;

  @override
  State<_ReadOnce> createState() => _ReadOnceState();
}

class _ReadOnceState extends State<_ReadOnce> {
  late final String _read = widget.token;

  @override
  Widget build(BuildContext context) => Scaffold(body: Text('lu : $_read'));
}
