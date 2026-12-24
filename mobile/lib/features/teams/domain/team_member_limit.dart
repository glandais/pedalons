import 'package:dio/dio.dart';

import '../../../api/generated/export.dart';

/// L'équipe a-t-elle rempli les places de l'offre Essentielle ? — `isTeamFull`
/// du site (`TeamMemberLimit.tsx`). Pour **rejoindre** ou **accepter** une
/// invitation : seuls les membres actifs comptent.
///
/// `memberLimit` est nul pour une équipe en offre Illimitée. À la limite, le
/// serveur refuse une adhésion, un ajout ou une invitation
/// (`TEAM_MEMBER_LIMIT_REACHED`, docs/LEDGER_*.md BILL-10). L'administration de
/// la plateforme n'y est pas tenue — à l'appelant de l'en exempter. Une équipe
/// repassée en offre Essentielle peut dépasser la limite
/// ([isTeamOverLimit]).
bool isTeamFull(TeamDetailDto team) {
  final int? limit = team.memberLimit;
  return limit != null && team.memberCount >= limit;
}

/// L'équipe compte plus de membres que la limite de son offre.
bool isTeamOverLimit(TeamDetailDto team) {
  final int? limit = team.memberLimit;
  return limit != null && team.memberCount > limit;
}

/// Ce que lit une personne qui ne peut pas rejoindre l'équipe complète : les
/// textes du site (`TeamFullNotice`), selon que l'équipe atteint ou dépasse la
/// limite de son offre. À traduire avec `limit`.
String teamFullMessageKey(TeamDetailDto team) => isTeamOverLimit(team)
    ? 'teams.membership.exceededAskAdmin'
    : 'teams.membership.fullAskAdmin';

/// « Rejoindre » cède-t-il la place à « Équipe complète » ? [member] : la
/// personne est membre, ou son adhésion est en vol. L'administration de la
/// plateforme est exemptée de la limite.
bool isTeamFullForJoin(
  TeamDetailDto team, {
  required bool member,
  required bool platformAdmin,
}) => !member && team.joinable && isTeamFull(team) && !platformAdmin;

/// Places occupées pour **inviter** : les membres plus les invitations en
/// attente, que le serveur compte à l'envoi (`requireRoomForInvitation`).
int teamInvitationSeats(TeamDetailDto team, int pendingInvitations) =>
    team.memberCount + pendingInvitations;

/// Une invitation de plus serait-elle refusée ? Le serveur reste l'autorité ;
/// ceci l'annonce d'avance. L'administration de la plateforme en est exemptée,
/// à l'appelant de s'en charger.
bool isTeamFullForInvitation(TeamDetailDto team, int pendingInvitations) {
  final int? limit = team.memberLimit;
  return limit != null &&
      teamInvitationSeats(team, pendingInvitations) >= limit;
}

/// La limite que porte un refus `TEAM_MEMBER_LIMIT_REACHED`
/// (`errorDetails.limit`), si la réponse la donne.
int? memberLimitOf(Object error) {
  if (error is! DioException) return null;
  final Object? data = error.response?.data;
  if (data is! Map) return null;
  final Object? details = data['errorDetails'];
  if (details is! Map) return null;
  final Object? limit = details['limit'];
  return limit is num ? limit.toInt() : null;
}
