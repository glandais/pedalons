package fr.pedalons.service.common;

import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.teams.response.TeamPermissionsDto;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.service.page.TeamPageAccessChecker;
import fr.pedalons.service.post.PostAccessChecker;
import fr.pedalons.service.ride.RideAccessChecker;
import fr.pedalons.service.route.RouteAccessChecker;
import fr.pedalons.service.trip.TripAccessChecker;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * The caller's rights in one team: the {@code permissions} block of {@code TeamDetailDto}
 * (docs/LEDGER_*.md API-279), the team's counterpart of {@link ContentPermissions}.
 *
 * <p>Each flag is the role rule of the matching access checker <em>and</em> the scope the matching
 * endpoint requires ({@code @RequiresScope}, docs/LEDGER_*.md API-270): {@code content} to create a
 * ride, a trip, a route or a post, {@code participate} to create an ad, {@code team_admin} to
 * change the team. A scope never grants a right; the role never lets an application's token past
 * a scope it lacks. The site, the app and the devices hold every scope ({@code
 * CallerSession.scopes()}), so for them the block is the role rule alone.
 *
 * <p>Never a rule of its own: each creation asks the checker's static {@code canWrite} (organizer
 * and module on — the rule of {@code CREATE}), the team edit {@link TeamPageAccessChecker#canWrite}
 * (the same admin rule as {@code TeamAccessChecker.UPDATE}). {@code TeamPermissionsTest} fails if
 * the block and a checker diverge.
 *
 * <p>Deliberate departure: {@code SecurityVerifier} lets a platform admin create in a module that
 * is off, whose content every listing then hides, platform admin included ({@code
 * RideAccessChecker.isEnabled}). The block says false there: stricter than the server, never the
 * other way round.
 *
 * <p>Costs nothing: the team and the role are in hand ({@code TeamAndRole}), the scopes come from
 * the request-scoped session, read once per request.
 */
public final class TeamPermissions {

  private TeamPermissions() {}

  /**
   * @param role the caller's real role in the team, null for a non-member or an anonymous caller
   * @param platformAdmin whether the caller is a platform admin
   * @param scopes what the session behind the request holds — {@code CallerSession.scopes()}
   */
  public static TeamPermissionsDto of(
      Team team, @Nullable TeamRole role, boolean platformAdmin, Set<OAuthScope> scopes) {
    boolean content = scopes.contains(OAuthScope.CONTENT);
    boolean participate = scopes.contains(OAuthScope.PARTICIPATE);
    boolean teamAdmin = scopes.contains(OAuthScope.TEAM_ADMIN);
    return new TeamPermissionsDto(
        content
            && (platformAdmin
                ? RideAccessChecker.isEnabled(team)
                : RideAccessChecker.canWrite(team, role)),
        content
            && (platformAdmin
                ? TripAccessChecker.isEnabled(team)
                : TripAccessChecker.canWrite(team, role)),
        content
            && (platformAdmin ? team.isEnableRoutes() : RouteAccessChecker.canWrite(team, role)),
        content && (platformAdmin ? team.isEnablePosts() : PostAccessChecker.canWrite(team, role)),
        // AdAccessChecker.CREATE: a member, ads on.
        participate && team.isEnableAds() && (platformAdmin || role != null),
        teamAdmin && (platformAdmin || TeamPageAccessChecker.canWrite(role)));
  }
}
