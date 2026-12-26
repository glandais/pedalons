package fr.pedalons.service.limits;

import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.TeamMemberLimitDetails;
import fr.pedalons.repository.team.TeamInvitationRepository;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

/**
 * The member cap of a team's tier, enforced on the six ways in (docs/LEDGER_*.md BILL-10): joining,
 * an addition by an administrator, sending an invitation, accepting one, joining by the team's
 * invitation link (docs/LEDGER_*.md API-340), and an accepted request to join (API-341). A cap only ever refuses an <i>arrival</i>: a team
 * brought back to the free plan with more members than the cap keeps them all.
 *
 * <p>Each check locks the team row before counting, so two arrivals racing for the last place are
 * served one after the other. Must run inside the caller's transaction.
 *
 * <p>A platform admin is exempt, whoever's membership they create — and so is an invitation they
 * sent, when the invitee accepts it (docs/LEDGER_*.md API-225): the invitee is the caller then, but
 * the arrival is the platform admin's doing, and an invitation the cap let through at sending must
 * not be refused at the click. Since {@code SEC-43} the direct addition is reserved to platform
 * admins, so the cap never refuses anything on that way in. The biketeam import does not come
 * through here at all.
 */
@ApplicationScoped
public class TeamMemberLimit {

  @Inject PlanLimits planLimits;

  @Inject TeamRepository teamRepository;

  @Inject UserTeamRepository userTeamRepository;

  @Inject TeamInvitationRepository invitationRepository;

  @Inject PedalonsQueryContext pedalonsContext;

  /**
   * One more member: a join (by invitation link included), an addition, an accepted invitation. Pending invitations are not
   * counted — the one being accepted is among them, and an invitation sent under the cap may still
   * find the team full if others came in meanwhile.
   *
   * @throws ConflictException {@code TEAM_MEMBER_LIMIT_REACHED} when the members already reach the
   *     cap
   */
  public void requireRoomForMember(Team team) {
    requireRoomForMember(team, pedalonsContext.isPlatformAdmin());
  }

  /**
   * One more member through an accepted invitation: exempt when the person who sent it is a platform
   * admin, whoever accepts it.
   *
   * @throws ConflictException {@code TEAM_MEMBER_LIMIT_REACHED} when the members already reach the
   *     cap
   */
  public void requireRoomForInvitedMember(Team team, User inviter) {
    requireRoomForMember(
        team, pedalonsContext.isPlatformAdmin() || (inviter != null && inviter.isPlatformAdmin()));
  }

  private void requireRoomForMember(Team team, boolean exempt) {
    Integer limit = exempt ? null : lockedLimit(team);
    if (limit == null) {
      return;
    }
    requireBelow(limit, userTeamRepository.countActiveMembers(team.getId()));
  }

  /**
   * One more invitation to {@code email}: members and pending invitations together must stay below
   * the cap, so that every invitation sent can still be accepted. A live invitation to the same
   * address is not counted — the new one replaces it.
   *
   * @throws ConflictException {@code TEAM_MEMBER_LIMIT_REACHED} when they already reach the cap
   */
  public void requireRoomForInvitation(Team team, String email) {
    Integer limit = pedalonsContext.isPlatformAdmin() ? null : lockedLimit(team);
    if (limit == null) {
      return;
    }
    long members = userTeamRepository.countActiveMembers(team.getId());
    long pending = invitationRepository.countPendingByTeam(team.getId(), email);
    requireBelow(limit, members + pending);
  }

  /** The cap that applies, the team row locked when there is one; null when none applies. */
  private Integer lockedLimit(Team team) {
    Integer limit = planLimits.forTeam(team).memberLimit();
    if (limit != null) {
      teamRepository.lockForMembership(team.getId());
    }
    return limit;
  }

  private static void requireBelow(int limit, long current) {
    if (current >= limit) {
      throw new ConflictException(
          ErrorCode.TEAM_MEMBER_LIMIT_REACHED, new TeamMemberLimitDetails(limit, current), null);
    }
  }
}
