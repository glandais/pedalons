package fr.pedalons.service.ridetemplate;

import fr.pedalons.domain.ridetemplate.RideTemplate;
import fr.pedalons.domain.ridetemplate.RideTemplateGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.common.RouteVisibilityCompatibility;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.Collection;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * What of the route and the leader a template group keeps can still be used, decided on read and in
 * this one place (docs/LEDGER_*.md API-339). Nothing stored is erased by a read: a route restored,
 * or a person back in the team, comes back with it.
 *
 * <ul>
 *   <li>A route is unusable when deleted, or {@code TEAM} under a template that is not. A draft or a
 *       route hidden by moderation stays usable: every caller of a template is an organizer or the
 *       platform admin, who may put such a route on a ride.
 *   <li>A leader is unusable when no longer a member of the team, or their account is deleted. With
 *       the team's leaders switched off (API-237) there is none, and none is missing.
 * </ul>
 */
@ApplicationScoped
public class RideTemplateGroupLinks {

  @Inject UserTeamRepository userTeamRepository;

  /** The links of the templates of one team, for one payload. */
  public record Links(Long teamId, boolean leaders, Set<Long> memberIds) {

    public @Nullable Route route(RideTemplateGroup group) {
      Route route = group.getRoute();
      return route != null
              && !route.isDeleted()
              && Objects.equals(route.getTeam().getId(), teamId)
              && RouteVisibilityCompatibility.compatible(
                  group.getTemplate().getVisibility(), route.getVisibility())
          ? route
          : null;
    }

    public @Nullable User leader(RideTemplateGroup group) {
      User leader = group.getLeader();
      return leaders && leader != null && memberIds.contains(leader.getId()) ? leader : null;
    }

    public boolean routeUnavailable(RideTemplateGroup group) {
      return group.getRoute() != null && route(group) == null;
    }

    public boolean leaderUnavailable(RideTemplateGroup group) {
      return leaders && group.getLeader() != null && leader(group) == null;
    }
  }

  /** One membership query for all the groups of {@code templates}, none without a leader. */
  public Links resolve(Team team, Collection<RideTemplate> templates) {
    boolean leaders = team.isEnableGroupLeader();
    Set<Long> memberIds = Set.of();
    if (leaders) {
      Set<Long> leaderIds =
          templates.stream()
              .flatMap(template -> template.getGroups().stream())
              .map(RideTemplateGroup::getLeader)
              .filter(Objects::nonNull)
              .map(User::getId)
              .collect(Collectors.toSet());
      memberIds =
          userTeamRepository.findMemberUserIds(team.getId(), team.getDomain().getId(), leaderIds);
    }
    return new Links(team.getId(), leaders, memberIds);
  }
}
