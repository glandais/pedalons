import 'dart:async';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/utils/unsaved_forms.dart';
import 'package:pedalons/features/auth/providers/pending_sign_in_link.dart';
import 'package:pedalons/features/teams/providers/team_access_probe.dart';

/// Un lien ou une notification sur une saisie en cours (docs/LEDGER_*.md
/// MOB-294).
void main() {
  late GoRouter router;
  late UnsavedForms forms;

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  /// L'accueil, puis un éditeur par nom de [editors], le dernier au-dessus.
  Future<void> open(
    WidgetTester tester, {
    List<String> editors = const <String>['a'],
  }) async {
    router = GoRouter(
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (_, _) => const Scaffold(body: Text('accueil')),
        ),
        GoRoute(
          path: '/editor/:name',
          builder: (_, GoRouterState state) =>
              _Editor(state.pathParameters['name']!),
        ),
        GoRoute(
          path: Paths.login(),
          builder: (_, _) => const Scaffold(body: Text('premier lien')),
        ),
        GoRoute(
          path: Paths.register(),
          builder: (_, _) => const Scaffold(body: Text('second lien')),
        ),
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
          builder: (_, _) => const Scaffold(body: Text('sortie')),
        ),
      ],
    );
    addTearDown(router.dispose);
    final ProviderContainer container = ProviderContainer();
    addTearDown(container.dispose);
    forms = container.read(unsavedFormsProvider);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    for (final String name in editors) {
      unawaited(router.push('/editor/$name'));
      await settle(tester);
    }
  }

  _EditorState editor(WidgetTester tester, String name) =>
      tester.state<_EditorState>(
        find.byWidgetPredicate(
          (Widget w) => w is _Editor && w.name == name,
          skipOffstage: false,
        ),
      );

  void openLink(String link, {TeamAccessProbe? teamAccess}) => unawaited(
    openDeepLink(
      router,
      link,
      signedIn: true,
      pending: PendingSignInLink(),
      teamAccess: teamAccess,
      unsavedForms: forms,
    ),
  );

  String shown() =>
      router.routerDelegate.currentConfiguration.last.matchedLocation;

  final Finder question = find.textContaining('Abandonner');

  testWidgets('rien de modifié : le lien s\'ouvre sans attendre', (
    WidgetTester tester,
  ) async {
    await open(tester);
    int moves = 0;
    router.routeInformationProvider.addListener(() => moves++);

    openLink(Paths.login());
    // Avant toute image et tout microtask : le chemin est resté synchrone.
    expect(moves, 1);
    await settle(tester);

    expect(question, findsNothing);
    expect(find.text('premier lien'), findsOneWidget);
  });

  testWidgets('« Annuler » garde aussi l\'écran posé par-dessus l\'éditeur', (
    WidgetTester tester,
  ) async {
    await open(tester);
    final _EditorState form = editor(tester, 'a')..dirty = true;
    unawaited(
      Navigator.of(form.context, rootNavigator: true).push(
        MaterialPageRoute<void>(
          builder: (_) => const Scaffold(body: Text('planificateur')),
        ),
      ),
    );
    await settle(tester);

    openLink(Paths.login());
    await settle(tester);
    expect(question, findsOneWidget);
    await tester.tap(find.text('non'));
    await settle(tester);

    expect(find.text('planificateur'), findsOneWidget);
    expect(form.mounted, isTrue);

    openLink(Paths.login());
    await settle(tester);
    await tester.tap(find.text('oui'));
    await settle(tester);
    expect(find.text('planificateur'), findsNothing);
    expect(find.text('premier lien'), findsOneWidget);
    expect(form.mounted, isFalse);
  });

  testWidgets('fermer la feuille sans répondre vaut « Annuler »', (
    WidgetTester tester,
  ) async {
    await open(tester);
    editor(tester, 'a').dirty = true;
    openLink(Paths.login());
    await settle(tester);

    await tester.binding.handlePopRoute();
    await settle(tester);

    expect(question, findsNothing);
    expect(shown(), '/editor/a');
  });

  testWidgets('deux liens : une seule question, le plus récent s\'ouvre', (
    WidgetTester tester,
  ) async {
    await open(tester);
    final _EditorState form = editor(tester, 'a')..dirty = true;

    openLink(Paths.login());
    await settle(tester);
    openLink(Paths.register());
    await settle(tester);
    expect(question, findsOneWidget);
    expect(form.asked, 1);

    await tester.tap(find.text('oui'));
    await settle(tester);
    expect(find.text('second lien'), findsOneWidget);
    expect(question, findsNothing);
  });

  testWidgets('deux liens refusés : une réponse vaut pour les deux', (
    WidgetTester tester,
  ) async {
    await open(tester);
    final _EditorState form = editor(tester, 'a')..dirty = true;

    openLink(Paths.login());
    openLink(Paths.register());
    await settle(tester);
    await tester.tap(find.text('non'));
    await settle(tester);

    expect(question, findsNothing);
    expect(form.asked, 1);
    expect(shown(), '/editor/a');
  });

  testWidgets('la question du bouton retour est partagée avec le lien', (
    WidgetTester tester,
  ) async {
    await open(tester);
    final _EditorState form = editor(tester, 'a')..dirty = true;

    await tester.binding.handlePopRoute();
    await settle(tester);
    expect(question, findsOneWidget);
    openLink(Paths.login());
    await settle(tester);
    expect(question, findsOneWidget);
    expect(form.asked, 1);

    await tester.tap(find.text('oui'));
    await settle(tester);
    expect(find.text('premier lien'), findsOneWidget);
  });

  group('pendant un enregistrement', () {
    testWidgets('réussi : le lien attend puis s\'ouvre sans question', (
      WidgetTester tester,
    ) async {
      await open(tester);
      final _EditorState form = editor(tester, 'a')
        ..dirty = true
        ..saving = true;

      openLink(Paths.login());
      await settle(tester);
      expect(question, findsNothing);
      expect(shown(), '/editor/a');

      form.saveSucceeds();
      await settle(tester);
      expect(form.asked, 0);
      expect(find.text('premier lien'), findsOneWidget);
    });

    testWidgets('échoué : la question se pose alors', (
      WidgetTester tester,
    ) async {
      await open(tester);
      final _EditorState form = editor(tester, 'a')
        ..dirty = true
        ..saving = true;

      openLink(Paths.login());
      await settle(tester);
      expect(question, findsNothing);

      form.saving = false;
      await settle(tester);
      expect(question, findsOneWidget);
      expect(form.mounted, isTrue);
    });

    // L'éditeur quitte l'écran en réussissant : cette navigation-là ne doit pas
    // passer pour un geste de la personne et faire perdre le lien.
    testWidgets('réussi, lien d\'une entité d\'équipe : ouvert aussi', (
      WidgetTester tester,
    ) async {
      await open(tester, editors: const <String>[]);
      // Ouvert par son adresse : c'est elle que la sonde compare.
      router.go('/editor/a');
      await settle(tester);
      final _EditorState form = editor(tester, 'a')
        ..dirty = true
        ..saving = true;
      final Completer<bool> probe = Completer<bool>();

      openLink(Paths.ride('vc', 'rando'), teamAccess: (_) => probe.future);
      await settle(tester);
      form.saveSucceeds();
      await settle(tester);
      probe.complete(true);
      await settle(tester);

      expect(question, findsNothing);
      expect(find.text('sortie'), findsOneWidget);
    });
  });

  testWidgets('la question suit la sonde de l\'équipe, l\'ouverture suit la '
      'réponse', (WidgetTester tester) async {
    await open(tester);
    editor(tester, 'a').dirty = true;
    final Completer<bool> probe = Completer<bool>();

    openLink(Paths.ride('vc', 'rando'), teamAccess: (_) => probe.future);
    await settle(tester);
    expect(question, findsNothing);

    probe.complete(true);
    await settle(tester);
    expect(question, findsOneWidget);
    await tester.tap(find.text('oui'));
    await settle(tester);
    expect(find.text('sortie'), findsOneWidget);
  });

  testWidgets('deux éditeurs modifiés dans la pile : une seule question, celle '
      'du dernier', (WidgetTester tester) async {
    await open(tester, editors: <String>['a', 'b']);
    final _EditorState below = editor(tester, 'a')..dirty = true;
    final _EditorState above = editor(tester, 'b')..dirty = true;

    openLink(Paths.login());
    await settle(tester);
    expect(find.text('Abandonner b ?'), findsOneWidget);
    await tester.tap(find.text('oui'));
    await settle(tester);

    expect(below.asked, 0);
    expect(above.asked, 1);
    expect(find.text('premier lien'), findsOneWidget);
  });

  testWidgets('un éditeur modifié sous un écran intact compte aussi', (
    WidgetTester tester,
  ) async {
    await open(tester, editors: <String>['a', 'b']);
    editor(tester, 'a').dirty = true;

    openLink(Paths.login());
    await settle(tester);
    expect(find.text('Abandonner a ?'), findsOneWidget);
  });

  testWidgets('enregistré pendant la question : le lien s\'ouvre même refusé', (
    WidgetTester tester,
  ) async {
    await open(tester);
    final _EditorState form = editor(tester, 'a')..dirty = true;
    openLink(Paths.login());
    await settle(tester);

    form.dirty = false;
    await tester.tap(find.text('non'));
    await settle(tester);
    expect(find.text('premier lien'), findsOneWidget);
  });

  testWidgets('un éditeur fermé ne retient plus rien', (
    WidgetTester tester,
  ) async {
    await open(tester);
    editor(tester, 'a').dirty = true;
    expect(forms.isClear, isFalse);
    router.go('/');
    await settle(tester);
    expect(forms.isClear, isTrue);
  });

  // Un dixième éditeur sans le mixin perdrait sa saisie en silence.
  test('tout éditeur qui a un `_dirty` prend UnsavedFormGuard', () {
    final List<File> editors = Directory('lib/features')
        .listSync(recursive: true)
        .whereType<File>()
        .where((File f) => f.path.endsWith('.dart'))
        .where((File f) => f.readAsStringSync().contains('bool get _dirty'))
        .toList();
    expect(editors.length, greaterThanOrEqualTo(9));
    expect(<String>[
      for (final File f in editors)
        if (!f.readAsStringSync().contains('UnsavedFormGuard<')) f.path,
    ], isEmpty);
  });
}

class _Editor extends ConsumerStatefulWidget {
  const _Editor(this.name);

  final String name;

  @override
  ConsumerState<_Editor> createState() => _EditorState();
}

/// Un éditeur réduit à ce que le registre en voit, retour compris.
class _EditorState extends ConsumerState<_Editor>
    with UnsavedFormGuard<_Editor> {
  bool dirty = false;
  bool saving = false;
  int asked = 0;

  @override
  bool get hasUnsavedChanges => dirty;

  @override
  bool get isFormBusy => saving;

  /// Comme les éditeurs : l'état d'abord, puis l'écran se quitte.
  void saveSucceeds() {
    dirty = false;
    saving = false;
    final GoRouter router = GoRouter.of(context);
    router.canPop() ? router.pop() : router.go('/');
  }

  @override
  Future<bool> askDiscard() async {
    asked++;
    return await showModalBottomSheet<bool>(
          context: context,
          useRootNavigator: true,
          builder: (BuildContext sheet) => Column(
            children: <Widget>[
              Text('Abandonner ${widget.name} ?'),
              TextButton(
                onPressed: () => Navigator.of(sheet).pop(false),
                child: const Text('non'),
              ),
              TextButton(
                onPressed: () => Navigator.of(sheet).pop(true),
                child: const Text('oui'),
              ),
            ],
          ),
        ) ??
        false;
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (bool didPop, Object? _) async {
      if (didPop) return;
      final NavigatorState navigator = Navigator.of(context);
      if (await confirmDiscard()) {
        dirty = false;
        navigator.pop();
      }
    },
    child: Scaffold(body: Text('éditeur ${widget.name}')),
  );
}
