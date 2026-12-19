import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/config/material_page_builder.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

/// docs/LEDGER_*.md MOB-271 : un lien vers l'éditeur d'une sortie pose la
/// sortie **sous** l'éditeur dans la même image. Elle est construite sans
/// jamais être mise en page, et la `SelectionArea` de sa description triait
/// quand même ses textes : « RenderBox was not laid out ».
void main() {
  const String table = 'Avant\n\n| A | B |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |';

  for (final bool later in <bool>[false, true]) {
    testWidgets('un tableau sur une page recouverte dès son ouverture, '
        '${later ? 'reçu ensuite' : 'déjà là'} : aucune erreur, et il '
        's\'affiche au retour', (WidgetTester tester) async {
      final ValueNotifier<bool> loaded = ValueNotifier<bool>(!later);
      addTearDown(loaded.dispose);
      GoRoute route(String path, Widget page) =>
          GoRoute(path: path, pageBuilder: materialPage((_, _) => page));
      final GoRouter router = GoRouter(
        routes: <RouteBase>[
          route('/', const Scaffold(body: Text('accueil'))),
          route(
            '/sortie',
            Scaffold(
              body: ValueListenableBuilder<bool>(
                valueListenable: loaded,
                builder: (_, bool ready, _) => CustomScrollView(
                  slivers: <Widget>[
                    if (ready)
                      const SliverToBoxAdapter(
                        child: PdlMarkdownBody(data: table),
                      ),
                  ],
                ),
              ),
            ),
          ),
          route('/editeur', const Scaffold(body: Text('éditeur'))),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp.router(
            theme: PedalonsTheme.build(Brightness.light),
            routerConfig: router,
          ),
        ),
      );

      router.push('/sortie');
      router.push('/editeur');
      await tester.pumpAndSettle();
      loaded.value = true;
      await tester.pumpAndSettle();
      expect(find.text('éditeur'), findsOneWidget);
      expect(tester.takeException(), isNull);

      router.pop();
      await tester.pumpAndSettle();
      expect(find.textContaining('Avant', findRichText: true), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
