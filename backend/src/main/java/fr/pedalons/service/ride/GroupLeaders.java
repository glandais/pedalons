package fr.pedalons.service.ride;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.repository.team.UserTeamRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jspecify.annotations.Nullable;

/** Who may be named as the leader of a group, of a ride or of a ride template. */
@ApplicationScoped
public class GroupLeaders {

  @Inject UserTeamRepository userTeamRepository;

  /**
   * The member designated to lead a group, or null.
   *
   * <p>Membership of the ride's team is checked rather than assumed. Without it, any user id in the
   * domain could be written into a group and rendered as its leader on a page every member reads —
   * a way to attribute a ride to someone who never agreed to lead it. Requiring participation
   * instead would be worse: groups are built before anyone has signed up.
   *
   * <p>The check is deliberately not re-run afterwards. A leader who later leaves the team keeps
   * the row: the group happened, and rewriting history on a membership change would silently
   * unattribute past rides. The read path renders whoever is there. Clients send the whole ride
   * back on every save — publishing, cancelling, a typo fix — so a leader the group already has is
   * kept as is: checking them again would lock the ride until someone cleared the leader.
   *
   * @param current the leader the group already has, kept without a check; null to check any id
   * @throws BusinessException {@link ErrorCode#RIDE_GROUP_LEADER_NOT_MEMBER}
   */
  public @Nullable User resolve(Long teamId, @Nullable User current, @Nullable String leaderId) {
    Long id = TsidUtils.toLongNullable(leaderId);
    if (id == null) {
      return null;
    }
    if (current != null && id.equals(current.getId())) {
      return current;
    }
    return userTeamRepository
        .findByUserAndTeam(id, teamId)
        .map(UserTeam::getUser)
        .orElseThrow(() -> new BusinessException(ErrorCode.RIDE_GROUP_LEADER_NOT_MEMBER));
  }
}
