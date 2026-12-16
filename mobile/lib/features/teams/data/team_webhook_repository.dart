import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';

final teamWebhookRepositoryProvider = Provider<TeamWebhookRepository>((ref) {
  return TeamWebhookRepository(ref.watch(teamWebhookClientProvider));
});

/// Le second webhook de l'équipe, celui des commentaires (NOTIF-23).
final teamCommentWebhookRepositoryProvider = Provider<TeamWebhookRepository>((
  ref,
) {
  return TeamWebhookRepository(
    ref.watch(teamWebhookClientProvider),
    purpose: TeamWebhookPurpose.comments,
  );
});

/// Ce que publie un webhook : les annonces de l'équipe, ou les commentaires
/// de ses sorties et de ses voyages.
enum TeamWebhookPurpose { announcements, comments }

/// Borne de `TeamWebhookRequest.url` au contrat.
const int kTeamWebhookUrlMaxLength = 1000;

/// Le webhook sortant d'une équipe (`/api/teams/{teamSlug}/webhook`,
/// administrateurs seulement — docs/LEDGER_*.md MOB-166) : ses annonces
/// publiées dans Slack, Discord, Mattermost ou sur une adresse https.
///
/// Les commentaires n'y nomment jamais leur auteur (docs/LEDGER_*.md NOTIF-23).
///
/// **L'URL est un secret** : l'API ne la rend jamais que masquée
/// (`TeamWebhookDto.maskedUrl`), et l'app n'en garde aucune copie.
class TeamWebhookRepository {
  TeamWebhookRepository(
    this._client, {
    TeamWebhookPurpose purpose = TeamWebhookPurpose.announcements,
  }) : _purpose = purpose; // ignore: prefer_initializing_formals

  final TeamWebhookClient _client;
  final TeamWebhookPurpose _purpose;

  /// L'état du webhook ; `configured` faux quand l'équipe n'en a pas.
  Future<TeamWebhookDto> get(String teamSlug) {
    return switch (_purpose) {
      TeamWebhookPurpose.announcements => _client.getTeamWebhook(
        teamSlug: teamSlug,
      ),
      TeamWebhookPurpose.comments => _client.getTeamCommentWebhook(
        teamSlug: teamSlug,
      ),
    };
  }

  /// Enregistre le webhook. [url] nul **garde l'adresse actuelle** : le champ
  /// est alors absent de la requête. Il est requis pour une première
  /// configuration. `WEBHOOK_URL_INVALID` si l'adresse n'est pas une adresse
  /// https publique.
  Future<TeamWebhookDto> save(
    String teamSlug, {
    String? url,
    required String language,
    required bool enabled,
  }) {
    final TeamWebhookRequest body = TeamWebhookRequest(
      url: url,
      language: language,
      enabled: enabled,
    );
    return switch (_purpose) {
      TeamWebhookPurpose.announcements => _client.saveTeamWebhook(
        teamSlug: teamSlug,
        body: body,
      ),
      TeamWebhookPurpose.comments => _client.saveTeamCommentWebhook(
        teamSlug: teamSlug,
        body: body,
      ),
    };
  }

  /// Envoie un message de test au webhook **enregistré**, pas à ce qui est
  /// saisi.
  Future<TeamWebhookTestDto> test(String teamSlug) {
    return switch (_purpose) {
      TeamWebhookPurpose.announcements => _client.testTeamWebhook(
        teamSlug: teamSlug,
      ),
      TeamWebhookPurpose.comments => _client.testTeamCommentWebhook(
        teamSlug: teamSlug,
      ),
    };
  }

  Future<void> delete(String teamSlug) {
    return switch (_purpose) {
      TeamWebhookPurpose.announcements => _client.deleteTeamWebhook(
        teamSlug: teamSlug,
      ),
      TeamWebhookPurpose.comments => _client.deleteTeamCommentWebhook(
        teamSlug: teamSlug,
      ),
    };
  }
}
