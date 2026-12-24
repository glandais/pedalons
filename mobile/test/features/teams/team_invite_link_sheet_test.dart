import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/teams/data/team_invitations_repository.dart';
import 'package:pedalons/features/teams/presentation/widgets/team_invite_link_sheet.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// La feuille « Lien d'invitation » (docs/LEDGER_*.md API-340).
class _Links implements TeamInvitationsRepository {
  TeamInviteLinkDto link = const TeamInviteLinkDto(active: false);
  Object? createError;
  final List<int> creations = <int>[];
  int revocations = 0;

  @override
  Future<TeamInviteLinkDto> getLink(String teamSlug) async => link;

  @override
  Future<TeamInviteLinkDto> createLink(
    String teamSlug, {
    required int validityDays,
  }) async {
    final Object? error = createError;
    if (error != null) throw error;
    creations.add(validityDays);
    return link = TeamInviteLinkDto(
      active: true,
      url: 'https://pedalons.fr/join?token=t${creations.length}',
      expiresAt: '2027-01-23T10:00:00Z',
    );
  }

  @override
  Future<void> revokeLink(String teamSlug) async {
    revocations++;
    link = const TeamInviteLinkDto(active: false);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  setUpAll(loadTestTranslations);

  final k = keys.teamAdminMembers;

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> open(WidgetTester tester, _Links links) async {
    tester.view.physicalSize = const Size(600, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [teamInvitationsRepositoryProvider.overrideWithValue(links)],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: const Scaffold(
            body: TeamInviteLinkSheet(teamSlug: 'n-peloton'),
          ),
        ),
      ),
    );
    await settle(tester);
  }

  Future<void> tap(WidgetTester tester, Key key) async {
    await tester.ensureVisible(find.byKey(key));
    await tester.tap(find.byKey(key));
    await settle(tester);
  }

  testWidgets('créer, copier, renouveler puis révoquer, avec confirmation', (
    WidgetTester tester,
  ) async {
    final List<String> copied = <String>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (MethodCall call) async {
        if (call.method == 'Clipboard.setData') {
          copied.add(
            (call.arguments as Map<Object?, Object?>)['text']! as String,
          );
        }
        return null;
      },
    );
    final _Links links = _Links();
    await open(tester, links);
    expect(find.byKey(k.inviteLinkUrl), findsNothing);

    await tap(tester, k.inviteLinkDays(7));
    await tap(tester, k.inviteLinkCreate);
    expect(links.creations, <int>[7]);
    expect(find.text('https://pedalons.fr/join?token=t1'), findsOneWidget);

    await tap(tester, k.inviteLinkCopy);
    expect(copied, <String>['https://pedalons.fr/join?token=t1']);

    await tap(tester, k.inviteLinkRenew);
    expect(links.creations, hasLength(1), reason: 'pas sans confirmation');
    await tap(tester, keys.profile.confirmDestructiveButton);
    expect(find.text('https://pedalons.fr/join?token=t2'), findsOneWidget);

    await tap(tester, k.inviteLinkRevoke);
    expect(links.revocations, 0);
    await tap(tester, keys.profile.confirmDestructiveButton);
    expect(links.revocations, 1);
    expect(find.byKey(k.inviteLinkCreate), findsOneWidget);
  });

  testWidgets('un refus du serveur se lit dans la feuille', (
    WidgetTester tester,
  ) async {
    final _Links links = _Links()
      ..createError = DioException(
        requestOptions: RequestOptions(path: '/'),
        type: DioExceptionType.connectionError,
      );
    await open(tester, links);
    await tap(tester, k.inviteLinkCreate);

    expect(find.byKey(k.inviteLinkError), findsOneWidget);
    expect(find.byKey(k.inviteLinkCreate), findsOneWidget);
  });
}
