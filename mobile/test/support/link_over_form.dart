import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/utils/unsaved_forms.dart';
import 'package:pedalons/features/auth/providers/pending_sign_in_link.dart';
import 'package:pedalons/keys.dart';

/// Un lien reçu pendant qu'un éditeur est affiché, ouvert comme `main.dart`
/// l'ouvre. La cible n'a pas à exister dans le routeur du test : l'adresse
/// atteinte suffit ([opened]).
class ReceivedLink {
  ReceivedLink._(this._tester, this._router, this._forms);

  /// À prendre tant que [field], un champ de l'éditeur, est affiché.
  factory ReceivedLink.over(WidgetTester tester, Finder field) {
    final BuildContext context = tester.element(field);
    return ReceivedLink._(
      tester,
      GoRouter.of(context),
      ProviderScope.containerOf(
        context,
        listen: false,
      ).read(unsavedFormsProvider),
    );
  }

  static final Finder question = find.byKey(
    keys.profile.confirmDestructiveMessage,
  );

  final WidgetTester _tester;
  final GoRouter _router;
  final UnsavedForms _forms;
  final String _path = Paths.login();

  bool get opened =>
      _router.routerDelegate.currentConfiguration.uri.path == _path;

  Future<void> open() async {
    unawaited(
      openDeepLink(
        _router,
        _path,
        signedIn: true,
        pending: PendingSignInLink(),
        unsavedForms: _forms,
      ),
    );
    await settle();
  }

  Future<void> settle() async {
    for (int i = 0; i < 12; i++) {
      await _tester.pump(const Duration(milliseconds: 50));
    }
  }
}

/// Un lien arrive sur l'éditeur affiché, comme `main.dart` le reçoit
/// (docs/LEDGER_*.md MOB-294) : la question se pose, « Annuler » garde
/// l'écran et la saisie du champ [field], « Abandonner » mène au lien.
///
/// Le formulaire doit déjà être modifié.
Future<void> expectLinkAsksBeforeDiscarding(
  WidgetTester tester, {
  required Finder field,
  required String typed,
}) async {
  final ReceivedLink link = ReceivedLink.over(tester, field);
  final Finder question = ReceivedLink.question;

  await link.open();
  expect(question, findsOneWidget);
  await tester.tap(find.text('Annuler'));
  await link.settle();
  expect(question, findsNothing);
  expect(
    find.descendant(of: field, matching: find.text(typed), matchRoot: true),
    findsOneWidget,
  );

  await link.open();
  expect(question, findsOneWidget);
  await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
  await link.settle();
  expect(question, findsNothing);
  expect(field, findsNothing);
  expect(link.opened, isTrue);
}
