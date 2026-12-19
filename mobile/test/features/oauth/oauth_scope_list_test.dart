import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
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

  testWidgets('un scope sans libellé : une ligne générique, jamais une clé '
      'brute', (WidgetTester tester) async {
    await pump(tester, <OAuthScope>[OAuthScope.$unknown, OAuthScope.openid]);

    expect(find.byKey(keys.oauth.scope(OAuthScope.openid)), findsOneWidget);
    expect(find.byKey(keys.oauth.scopeUnknown), findsOneWidget);
    expect(find.text('Une autre autorisation'), findsOneWidget);
    expect(
      find.text(
        'Cette version de l\'app ne sait pas la décrire. Mettez l\'app à jour '
        'pour savoir ce qu\'elle ouvre avant d\'autoriser.',
      ),
      findsOneWidget,
    );
    expect(
      find.byWidgetPredicate(
        (Widget w) => w is Text && (w.data ?? '').startsWith('oauth.scopes.'),
      ),
      findsNothing,
    );
    // En fin de liste, après les scopes nommés, quel que soit l'ordre reçu.
    expect(
      tester.getTopLeft(find.byKey(keys.oauth.scopeUnknown)).dy,
      greaterThan(
        tester.getTopLeft(find.byKey(keys.oauth.scope(OAuthScope.openid))).dy,
      ),
    );
  });

  testWidgets('deux scopes sans libellé : une seule ligne', (
    WidgetTester tester,
  ) async {
    await pump(tester, <OAuthScope>[
      OAuthScope.$unknown,
      OAuthScope.read,
      OAuthScope.$unknown,
    ]);

    expect(find.byKey(keys.oauth.scopeUnknown), findsOneWidget);
    expect(find.text('Une autre autorisation'), findsOneWidget);
  });

  testWidgets('un scope sans libellé ajouté à un accord : « Nouveau »', (
    WidgetTester tester,
  ) async {
    await pump(
      tester,
      <OAuthScope>[OAuthScope.openid, OAuthScope.$unknown],
      <OAuthScope>[OAuthScope.$unknown],
    );

    expect(
      find.byKey(keys.oauth.scopeNew(OAuthScope.$unknown)),
      findsOneWidget,
    );
    expect(find.byKey(keys.oauth.scopeNew(OAuthScope.openid)), findsNothing);
    expect(find.text('NOUVEAU'), findsOneWidget);
  });

  test('chaque scope a ses libellés en français et en anglais', () {
    for (final String lang in <String>['fr', 'en']) {
      final Map<String, dynamic> data = json.decode(
        File('assets/l10n/$lang.json').readAsStringSync(),
      ) as Map<String, dynamic>;
      final Map<String, dynamic> scopes =
          (data['oauth'] as Map<String, dynamic>)['scopes']
              as Map<String, dynamic>;
      final List<(String, bool)> expected = <(String, bool)>[
        for (final OAuthScope s in OAuthScope.$valuesDefined)
          (oauthScopeKey(s)!, true),
        ('unknown', false),
      ];
      for (final (String key, bool hasShort) in expected) {
        final Map<String, dynamic>? entry =
            scopes[key] as Map<String, dynamic>?;
        expect(entry, isNotNull, reason: '$lang $key');
        for (final String field in <String>[
          'title',
          'description',
          if (hasShort) 'short',
        ]) {
          expect(
            entry![field],
            allOf(isA<String>(), isNotEmpty),
            reason: '$lang oauth.scopes.$key.$field',
          );
        }
      }
    }
  });
}
