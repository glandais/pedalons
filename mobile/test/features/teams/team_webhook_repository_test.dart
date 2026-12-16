import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/teams/data/team_webhook_repository.dart';

/// NOTIF-23 : la finalité du dépôt choisit l'appel du client.
class _Client implements TeamWebhookClient {
  final List<String> calls = <String>[];

  static const TeamWebhookDto _dto = TeamWebhookDto(
    configured: false,
    enabled: false,
  );

  @override
  Future<TeamWebhookDto> getTeamWebhook({required String teamSlug}) async {
    calls.add('getTeamWebhook');
    return _dto;
  }

  @override
  Future<TeamWebhookDto> getTeamCommentWebhook({
    required String teamSlug,
  }) async {
    calls.add('getTeamCommentWebhook');
    return _dto;
  }

  @override
  Future<TeamWebhookDto> saveTeamWebhook({
    required String teamSlug,
    required TeamWebhookRequest body,
  }) async {
    calls.add('saveTeamWebhook');
    return _dto;
  }

  @override
  Future<TeamWebhookDto> saveTeamCommentWebhook({
    required String teamSlug,
    required TeamWebhookRequest body,
  }) async {
    calls.add('saveTeamCommentWebhook');
    return _dto;
  }

  @override
  Future<TeamWebhookTestDto> testTeamWebhook({required String teamSlug}) async {
    calls.add('testTeamWebhook');
    return const TeamWebhookTestDto(success: true);
  }

  @override
  Future<TeamWebhookTestDto> testTeamCommentWebhook({
    required String teamSlug,
  }) async {
    calls.add('testTeamCommentWebhook');
    return const TeamWebhookTestDto(success: true);
  }

  @override
  Future<void> deleteTeamWebhook({required String teamSlug}) async {
    calls.add('deleteTeamWebhook');
  }

  @override
  Future<void> deleteTeamCommentWebhook({required String teamSlug}) async {
    calls.add('deleteTeamCommentWebhook');
  }
}

Future<void> _all(TeamWebhookRepository r) async {
  await r.get('t');
  await r.save('t', language: 'fr', enabled: true);
  await r.test('t');
  await r.delete('t');
}

void main() {
  test('les annonces par défaut', () async {
    final _Client client = _Client();
    await _all(TeamWebhookRepository(client));
    expect(client.calls, <String>[
      'getTeamWebhook',
      'saveTeamWebhook',
      'testTeamWebhook',
      'deleteTeamWebhook',
    ]);
  });

  test('les commentaires choisissent les appels des commentaires', () async {
    final _Client client = _Client();
    await _all(
      TeamWebhookRepository(client, purpose: TeamWebhookPurpose.comments),
    );
    expect(client.calls, <String>[
      'getTeamCommentWebhook',
      'saveTeamCommentWebhook',
      'testTeamCommentWebhook',
      'deleteTeamCommentWebhook',
    ]);
  });
}
