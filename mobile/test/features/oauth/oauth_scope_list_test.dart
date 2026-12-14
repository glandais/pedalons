import 'package:pedalons/core/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/oauth/presentation/widgets/oauth_scope_list.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// La liste des autorisations demandées (docs/LEDGER_*.md API-270, MOB-248) :
/// une ligne par scope dans l'ordre reçu, « Nouveau » seulement quand un accord
/// existait.
void main() {
  setUpAll(loadTestTranslations);

  Future<void> pump(
    WidgetTester tester,
    List<OAuthScope> scopes, [
    List<OAuthScope> newScopes = const <OAuthScope>[],
  ]) async {
    tester.view.physicalSize = const Size(400, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Scaffold(
          body: SingleChildScrollView(
            child: OAuthScopeList(scopes: scopes, newScopes: newScopes),
          ),
        ),
      ),
    );
  }

  testWidgets('les sept scopes : un titre et une description chacun', (
    WidgetTester tester,
  ) async {
    await pump(tester, OAuthScope.$valuesDefined);

    for (final OAuthScope s in OAuthScope.$valuesDefined) {
      expect(find.byKey(keys.oauth.scope(s)), findsOneWidget, reason: '$s');
    }
    expect(find.text('Administrer vos équipes en votre nom'), findsOneWidget);
    expect(find.text('La lire, jamais la changer'), findsOneWidget);
  });

  testWidgets('l\'ordre reçu est celui de l\'écran', (
    WidgetTester tester,
  ) async {
    await pump(tester, <OAuthScope>[OAuthScope.content, OAuthScope.openid]);

    expect(
      tester.getTopLeft(find.byKey(keys.oauth.scope(OAuthScope.content))).dy,
      lessThan(
        tester.getTopLeft(find.byKey(keys.oauth.scope(OAuthScope.openid))).dy,
      ),
    );
  });

  testWidgets('« Nouveau » : seulement ce qui s\'ajoute à un accord', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      <OAuthScope>[OAuthScope.openid, OAuthScope.read],
      <OAuthScope>[OAuthScope.read],
    );

    expect(find.byKey(keys.oauth.scopeNew(OAuthScope.read)), findsOneWidget);
    expect(find.byKey(keys.oauth.scopeNew(OAuthScope.openid)), findsNothing);
    expect(find.text('NOUVEAU'), findsOneWidget);
  });

  testWidgets('sans accord, tout est nouveau : aucun badge', (
    WidgetTester tester,
  ) async {
    final List<OAuthScope> all = <OAuthScope>[
      OAuthScope.openid,
      OAuthScope.read,
    ];
    await pump(tester, all, all);

    expect(find.text('NOUVEAU'), findsNothing);
  });

  testWidgets('une valeur inconnue de cette version n\'est pas montrée', (
    WidgetTester tester,
  ) async {
    await pump(tester, <OAuthScope>[OAuthScope.openid, OAuthScope.$unknown]);

    expect(find.byKey(keys.oauth.scope(OAuthScope.openid)), findsOneWidget);
    expect(find.byKey(keys.oauth.scope(OAuthScope.$unknown)), findsNothing);
  });
}
