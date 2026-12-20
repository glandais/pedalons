import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/profile/data/profile_repository.dart';
import 'package:pedalons/features/profile/presentation/widgets/authorized_applications_section.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// « Applications autorisées » (docs/LEDGER_*.md API-270, MOB-248) : la liste,
/// l'accord non mémorisé, et le retrait confirmé.
class _FakeRepository implements ProfileRepository {
  _FakeRepository(this.apps);

  List<AuthorizedApplicationDto> apps;
  final List<String> revoked = <String>[];

  @override
  Future<List<AuthorizedApplicationDto>> listAuthorizedApplications() async =>
      apps;

  @override
  Future<void> revokeAuthorizedApplication(String clientId) async {
    revoked.add(clientId);
    apps = apps
        .where((AuthorizedApplicationDto a) => a.clientId != clientId)
        .toList();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  setUpAll(loadTestTranslations);

  Future<_FakeRepository> pumpCard(
    WidgetTester tester,
    List<AuthorizedApplicationDto> apps,
  ) async {
    tester.view.physicalSize = const Size(400, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final _FakeRepository repository = _FakeRepository(apps);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          profileRepositoryProvider.overrideWithValue(repository),
          authorizedApplicationsProvider.overrideWith(
            (ref) => ref
                .read(profileRepositoryProvider)
                .listAuthorizedApplications(),
          ),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const Scaffold(
            body: SingleChildScrollView(child: AuthorizedApplicationsCard()),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    return repository;
  }

  const AuthorizedApplicationDto remembered = AuthorizedApplicationDto(
    clientId: 'pdl_a',
    applicationName: 'Mon appli',
    scopes: <OAuthScope>[OAuthScope.openid, OAuthScope.read],
    remembered: true,
    authorizedAt: '2026-09-01T08:00:00Z',
    activeSessions: 2,
    lastUsedAt: '2026-09-02T08:00:00Z',
    clientKind: 'REGISTERED',
  );
  const AuthorizedApplicationDto notRemembered = AuthorizedApplicationDto(
    clientId: 'pdl_b',
    applicationName: 'Autre appli',
    scopes: <OAuthScope>[OAuthScope.openid],
    remembered: false,
    authorizedAt: '2026-08-01T08:00:00Z',
    activeSessions: 1,
    clientKind: 'REGISTERED',
  );

  testWidgets('chaque application : nom, identifiant, badges, connexions', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, <AuthorizedApplicationDto>[remembered]);

    expect(find.byKey(keys.profile.authorizedApp('pdl_a')), findsOneWidget);
    expect(find.text('Mon appli'), findsOneWidget);
    expect(find.text('pdl_a'), findsOneWidget);
    expect(find.text('IDENTIFIANT'), findsOneWidget);
    expect(find.text('LECTURE'), findsOneWidget);
    expect(find.textContaining('2 connexions actives'), findsOneWidget);
    expect(
      find.byKey(keys.profile.authorizedAppNotRemembered('pdl_a')),
      findsNothing,
    );
    expect(find.byKey(keys.profile.noAuthorizedApp), findsNothing);
  });

  testWidgets('un accord non mémorisé le dit', (WidgetTester tester) async {
    await pumpCard(tester, <AuthorizedApplicationDto>[notRemembered]);

    expect(
      find.byKey(keys.profile.authorizedAppNotRemembered('pdl_b')),
      findsOneWidget,
    );
    expect(find.textContaining('1 connexion active'), findsOneWidget);
  });

  testWidgets('le client intégré se dit de Pédalons', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, <AuthorizedApplicationDto>[
      notRemembered.copyWith(
        clientId: 'pedalons:mcp',
        applicationName: 'Pédalons MCP',
        clientKind: 'BUILTIN',
      ),
    ]);

    expect(
      find.byKey(keys.profile.authorizedAppBuiltin('pedalons:mcp')),
      findsOneWidget,
    );
  });

  testWidgets('un client décrit par un document : par qui, non vérifié', (
    WidgetTester tester,
  ) async {
    await pumpCard(tester, <AuthorizedApplicationDto>[
      notRemembered.copyWith(
        clientId: 'https://client.example.org/c.json',
        clientKind: 'METADATA_DOCUMENT',
        clientHost: 'client.example.org',
      ),
    ]);

    expect(
      find.byKey(
        keys.profile.authorizedAppDescribedBy(
          'https://client.example.org/c.json',
        ),
      ),
      findsOneWidget,
    );
    expect(
      find.text('Décrite par client.example.org, non vérifiée'),
      findsOneWidget,
    );
  });

  testWidgets('sans application : la ligne vide', (WidgetTester tester) async {
    await pumpCard(tester, const <AuthorizedApplicationDto>[]);

    expect(find.byKey(keys.profile.noAuthorizedApp), findsOneWidget);
    expect(
      find.text('Aucune application n\'a accès à votre compte.'),
      findsOneWidget,
    );
  });

  testWidgets('retirer l\'accès ne retire que l\'application confirmée', (
    WidgetTester tester,
  ) async {
    final _FakeRepository repository = await pumpCard(
      tester,
      <AuthorizedApplicationDto>[remembered, notRemembered],
    );

    await tester.tap(find.byKey(keys.profile.revokeAuthorizedApp('pdl_b')));
    await tester.pumpAndSettle();
    expect(repository.revoked, isEmpty, reason: 'rien sans confirmation');
    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await tester.pumpAndSettle();

    expect(repository.revoked, <String>['pdl_b']);
    expect(find.byKey(keys.profile.authorizedApp('pdl_b')), findsNothing);
    expect(find.byKey(keys.profile.authorizedApp('pdl_a')), findsOneWidget);
  });
}
