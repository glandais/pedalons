package fr.pedalons.service.common;

import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.TeamRole;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * Who the caller is to the teams of one page: their user id, whether they are a platform admin, and
 * their role in each team of the page they belong to. Resolved once per page by {@link
 * MemberNamesVisibility#callerRoles} — never per row (docs/LEDGER_*.md API-176) — and read by the
 * member-name rule (API-144) and by the permissions block of every entity on the page.
 *
 * <p>A platform admin's roles are not looked up: every rule they meet answers yes for them, as
 * {@code SecurityVerifier} does, so the map stays empty and costs no query.
 *
 * <p>It also carries the scopes the caller holds (docs/LEDGER_*.md API-270): every scope for anyone
 * who is not an application's token, so the permissions block of an entity reads what the
 * application's token may do, never more than the role allows.
 *
 * @param roles team id → the caller's real role; a team they do not belong to is absent
 * @param scopes what the caller's token holds; all of them unless an application's session holds
 *     fewer
 */
public record CallerRoles(
    @Nullable Long userId,
    boolean platformAdmin,
    Map<Long, TeamRole> roles,
    Set<OAuthScope> scopes) {

  /** An anonymous caller: no user, no role anywhere. */
  public static final CallerRoles ANONYMOUS = new CallerRoles(null, false, Map.of());

  public CallerRoles {
    roles = Map.copyOf(roles);
    scopes = Set.copyOf(scopes);
  }

  /** A caller whose token holds every scope: the site, the app, a counter, a test. */
  public CallerRoles(@Nullable Long userId, boolean platformAdmin, Map<Long, TeamRole> roles) {
    this(userId, platformAdmin, roles, OAuthScope.ALL);
  }

  /** Whether the caller's token holds {@code scope}. */
  public boolean allows(OAuthScope scope) {
    return scopes.contains(scope);
  }

  /** The caller's real role in this team, null when they are not a member. */
  public @Nullable TeamRole roleIn(Long teamId) {
    return roles.get(teamId);
  }

  /**
   * Whether the caller may be told the names of this team's members, comment on its content and see
   * who takes part: {@code member || platformAdmin}, the rule of {@code CommentAccessChecker} and
   * {@link MemberNamesVisibility} (docs/LEDGER_*.md API-144).
   */
  public boolean seesMembers(Long teamId) {
    return userId != null && (platformAdmin || roles.containsKey(teamId));
  }

  /**
   * Whether the caller organises or administers this team — the moderator roles of {@code
   * MemberRouteVisibility#routeVisible}, which pick the routes their GPS services are sent. Being a
   * platform admin is not one: the sync reads the caller's role in the team only.
   */
  public boolean moderates(Long teamId) {
    TeamRole role = roles.get(teamId);
    return role == TeamRole.ORGANIZER || role == TeamRole.ADMIN;
  }

  /** The teams, among these, whose member names the caller may see. */
  public Set<Long> teamsWithNames(Collection<Long> teamIds) {
    if (userId == null) {
      return Set.of();
    }
    if (platformAdmin) {
      return Set.copyOf(teamIds);
    }
    return Set.copyOf(teamIds.stream().filter(roles::containsKey).toList());
  }
}
