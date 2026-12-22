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

/// Un lien arrive sur l'éditeur affiché, comme `main.dart` le reçoit
/// (docs/LEDGER_*.md MOB-294) : la question se pose, « Annuler » garde
/// l'écran et la saisie du champ [field], « Abandonner » mène au lien.
///
/// Le formulaire doit déjà être modifié. La cible n'a pas à exister dans le
/// routeur du test : l'adresse atteinte suffit.
Future<void> expectLinkAsksBeforeDiscarding(
  WidgetTester tester, {
  required Finder field,
  required String typed,
}) async {
  final BuildContext context = tester.element(field);
  final GoRouter router = GoRouter.of(context);
  final UnsavedForms forms = ProviderScope.containerOf(
    context,
    listen: false,
  ).read(unsavedFormsProvider);
  final Finder question = find.byKey(keys.profile.confirmDestructiveMessage);
  final String link = Paths.login();

  Future<void> settle() async {
    for (int i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> openLink() async {
    unawaited(
      openDeepLink(
        router,
        link,
        signedIn: true,
        pending: PendingSignInLink(),
        unsavedForms: forms,
      ),
    );
    await settle();
  }

  await openLink();
  expect(question, findsOneWidget);
  await tester.tap(find.text('Annuler'));
  await settle();
  expect(question, findsNothing);
  expect(
    find.descendant(of: field, matching: find.text(typed), matchRoot: true),
    findsOneWidget,
  );

  await openLink();
  expect(question, findsOneWidget);
  await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
  await settle();
  expect(question, findsNothing);
  expect(field, findsNothing);
  expect(router.routerDelegate.currentConfiguration.uri.path, link);
}
