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
