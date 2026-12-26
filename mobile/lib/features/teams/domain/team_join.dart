import '../../../api/generated/export.dart';

/// L'équipe se rejoint-elle **sur demande** (ledger `API-341`) ? On n'en est
/// pas membre, elle est visible et fermée. Aucun réglage à part : c'est ce que
/// disent `visibility` et `joinable`.
bool canRequestToJoin(TeamDetailDto team) =>
    team.role == null && !team.joinable && team.visibility != 'TEAM';

/// Où en est ma demande, `null` sans demande. Lu sur une équipe **relue seule** :
/// les listes ne portent pas `joinRequest`.
JoinRequestStatus? joinRequestStatusOf(TeamDetailDto team) {
  final String? status = team.joinRequest?.status;
  return status == null ? null : JoinRequestStatus.fromJson(status);
}

/// Ma demande a été refusée, et le délai court encore.
bool joinRequestDeclined(TeamDetailDto team) =>
    canRequestToJoin(team) &&
    joinRequestStatusOf(team) == JoinRequestStatus.declined;
