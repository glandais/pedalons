import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';

final teamJoinRequestsRepositoryProvider = Provider<TeamJoinRequestsRepository>(
  (ref) {
    return TeamJoinRequestsRepository(
      ref.watch(teamJoinRequestsClientProvider),
    );
  },
);

/// Borne de `CreateJoinRequestRequest.message` au contrat.
const int kJoinRequestMessageMaxLength = 280;

/// Les demandes pour rejoindre une équipe
/// (`/api/teams/{teamSlug}/join-requests`, docs/LEDGER_*.md API-341) : envoyer
/// et retirer la sienne ; les lire et y répondre, pour le rôle Administrateur.
class TeamJoinRequestsRepository {
  TeamJoinRequestsRepository(this._client);

  final TeamJoinRequestsClient _client;

  /// Un message vide part sans champ. `ALREADY_MEMBER`,
  /// `TEAM_JOIN_REQUEST_NOT_NEEDED`, `TEAM_JOIN_REQUEST_TOO_SOON`,
  /// `TEAM_JOIN_REQUEST_RATE_LIMITED`.
  Future<JoinRequestDto> request(String teamSlug, {String? message}) {
    final String? text = message?.trim();
    return _client.requestToJoin(
      teamSlug: teamSlug,
      body: CreateJoinRequestRequest(
        message: text == null || text.isEmpty ? null : text,
      ),
    );
  }

  /// Sans demande en attente, ne fait rien.
  Future<void> withdraw(String teamSlug) =>
      _client.withdrawJoinRequest(teamSlug: teamSlug);

  /// Les demandes en attente, les plus anciennes d'abord : la première page
  /// seulement, comme le site — chaque réponse la relit.
  Future<JoinRequestListResponse> listPending(String teamSlug) =>
      _client.listJoinRequests(teamSlug: teamSlug);

  /// `TEAM_MEMBER_LIMIT_REACHED` (la demande reste), `TEAM_JOIN_REQUEST_CLOSED`.
  Future<void> accept(String teamSlug, String requestId) =>
      _client.acceptJoinRequest(teamSlug: teamSlug, requestId: requestId);

  /// `TEAM_JOIN_REQUEST_CLOSED`.
  Future<void> decline(String teamSlug, String requestId) =>
      _client.declineJoinRequest(teamSlug: teamSlug, requestId: requestId);
}
