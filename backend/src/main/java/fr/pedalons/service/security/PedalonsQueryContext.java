package fr.pedalons.service.security;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.repository.platform.DomainRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.RefreshTokenCookieFactory;
import fr.pedalons.service.auth.RefreshTokenRotation;
import fr.pedalons.service.auth.TokenClaims;
import fr.pedalons.service.team.TeamService;
import io.quarkus.security.identity.SecurityIdentity;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.RequestScoped;
import jakarta.inject.Inject;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import org.eclipse.microprofile.jwt.JsonWebToken;
import org.jspecify.annotations.Nullable;

@RequestScoped
public class PedalonsQueryContext {

  @Inject SecurityIdentity identity;

  @Inject RoutingContext routingContext;

  @Inject RefreshTokenRotation refreshTokenRotation;

  @Inject DomainResolver domainResolver;

  @Inject RefreshTokenCookieFactory refreshTokenCookies;

  @Inject DomainRepository domainRepository;

  @Inject TileTokenContext tileTokenContext;

  @Inject CallerSession callerSession;

  @Nullable User user;

  boolean initialized = false;

  /** The caller is an application or a device, not the member — see {@link #isPlatformAdmin()}. */
  boolean delegated = false;

  /** Memoized result of {@link #getUserNullable()} — see the javadoc there. */
  @Nullable User activeUser;

  boolean activeUserResolved = false;

  /**
   * The caller's role per team, as read during this request — see {@link #teamRoles}. An empty
   * {@code Optional} is an answer too: read, not a member.
   */
  final Map<Long, Optional<TeamRole>> teamRoles = new HashMap<>();

  @Inject TeamService teamService;

  @Inject UserRepository userRepository;

  @Inject UserTeamRepository userTeamRepository;

  // for test
  public void setUserForTest(@Nullable User user) {
    this.initialized = true;
    this.delegated = false;
    this.user = user;
    invalidateUser();
  }

  /** For tests: {@code user} through an external application or a paired device. */
  public void setDelegatedUserForTest(User user) {
    setUserForTest(user);
    this.delegated = true;
  }

  public Domain getDomain() {
    return domainResolver.getDomain();
  }

  public Long getDomainId() {
    return domainResolver.getDomainId();
  }

  public @Nullable Domain getDomainNullable() {
    return domainResolver.getDomainNullable();
  }

  public @Nullable Long getPinnedTeamIdNullable() {
    return domainResolver.getPinnedTeamIdNullable();
  }

  public User getUser() {
    User user = getUserNullable();
    if (user == null) {
      throw new ForbiddenException();
    }
    return user;
  }

  @Nullable
  public Long getUserIdNullable() {
    init();
    return user != null ? user.getId() : null;
  }

  public Long getUserId() {
    init();
    if (user == null) {
      throw new ForbiddenException();
    }
    return user.getId();
  }

  /**
   * The authenticated user of this request, or {@code null}.
   *
   * <p>Resolved at most once per request. The interceptors ({@code @Logged}, {@code @Admin}, {@code
   * @CheckAccess}), the security verifier and the services each ask for the current user
   * independently — half a dozen calls on a single endpoint is normal — and every one of them used
   * to issue its own {@code User WHERE id = ? AND deleted = false} SELECT. The lookup is a pure
   * re-validation of what {@link #doInit()} already resolved (its query filters {@code deleted =
   * false} too), so the answer cannot change mid-request unless this request itself soft-deletes the
   * user — which is what {@link #invalidateUser()} is for.
   */
  public @Nullable User getUserNullable() {
    init();
    if (user == null) {
      return null;
    }
    if (!activeUserResolved) {
      // Re-validates the account doInit() found on this request's site, on that site only.
      activeUser =
          userRepository
              .findActiveByIdAndDomain(user.getDomain().getId(), user.getId())
              .orElse(null);
      activeUserResolved = true;
    }
    return activeUser;
  }

  /**
   * Drops the memoized current user so the next {@link #getUserNullable()} hits the database again.
   * Call this after changing whether the current user still counts as active — soft-deleting them,
   * for instance.
   */
  public void invalidateUser() {
    activeUser = null;
    activeUserResolved = false;
    invalidateTeamRoles();
  }

  /**
   * The caller's role in each of these teams they belong to; a team they are not a member of is
   * absent. Anonymous: empty, no query.
   *
   * <p>Read at most once per team and per request (docs/LEDGER_*.md API-177). The access checker,
   * the entity lookups that ask whether the trash shows and the permissions block of the answer
   * each need the role; they used to read it one after the other, four times on a detail. Only the
   * teams not asked about yet go to the database, in one query, so a list keeps its single lookup
   * per page. The role is the real one: a platform admin's bypass and the scopes of an
   * application's token are applied by the callers, never here.
   *
   * <p>The answer depends on the membership row and on neither the team nor the account being
   * deleted. A request that writes any of the three must call {@link #invalidateTeamRoles()}
   * after the write: joining, accepting an invitation, changing a role, removing a member or
   * leaving ({@code TeamMembershipService}), creating or trashing a team ({@code TeamService}),
   * the biketeam migration; deleting the account goes through {@link #invalidateUser()}. A new
   * write to {@code user_teams} needs the same call.
   */
  public Map<Long, TeamRole> teamRoles(Collection<Long> teamIds) {
    init();
    User caller = user;
    if (caller == null || teamIds.isEmpty()) {
      return Map.of();
    }
    List<Long> unread =
        teamIds.stream().distinct().filter(id -> !teamRoles.containsKey(id)).toList();
    if (!unread.isEmpty()) {
      // The account's own domain: the clause that keeps a membership in one domain from vouching
      // for a team in another, without depending on the host (a Garmin resolves its account from
      // the token alone).
      Map<Long, TeamRole> read =
          userTeamRepository.findMemberRoles(caller.getId(), caller.getDomain().getId(), unread);
      for (Long teamId : unread) {
        teamRoles.put(teamId, Optional.ofNullable(read.get(teamId)));
      }
    }
    Map<Long, TeamRole> roles = new HashMap<>();
    for (Long teamId : teamIds) {
      teamRoles.get(teamId).ifPresent(role -> roles.put(teamId, role));
    }
    return roles;
  }

  /** {@link #teamRoles} for one team: the caller's role, null when they are not a member. */
  public @Nullable TeamRole teamRole(Long teamId) {
    return teamRoles(List.of(teamId)).get(teamId);
  }

  /**
   * Forgets every role read so far, so the next {@link #teamRoles} hits the database again. Call
   * it after this request changed a membership, or trashed a team — the list is on {@link
   * #teamRoles}. Everything goes, not one team: such a write is rare, and nothing can be missed.
   */
  public void invalidateTeamRoles() {
    teamRoles.clear();
  }

  /**
   * God mode for the user behind the current request. Callers holding a {@link User} resolved
   * outside the request context — an ICS calendar token, for instance — must use {@link
   * User#isPlatformAdmin()} directly instead.
   *
   * <p>Never for an external application or a paired device: an admin's Karoo, or the application
   * they connected, holds no more than their role in each team (docs/LEDGER_*.md API-203). Hence
   * this method and not {@link User#isPlatformAdmin()} for the caller — {@code ArchitectureTest}
   * checks it.
   */
  public boolean isPlatformAdmin() {
    User userNullable = getUserNullable();
    return userNullable != null && !delegated && !isOnAlias() && userNullable.isPlatformAdmin();
  }

  /**
   * The platform is administered from the main site only: a session opened on a team's own domain
   * never carries platform rights, whoever it belongs to (docs/LEDGER_*.md API-269).
   */
  private boolean isOnAlias() {
    ResolvedSite site = domainResolver.getResolvedSiteNullable();
    return site != null && site.isAlias();
  }

  /** Whether the caller is an external application or a paired device rather than the member. */
  public boolean isDelegated() {
    init();
    return delegated;
  }

  void init() {
    if (!initialized) {
      doInit();
      initialized = true;
    }
  }

  void doInit() {
    Domain domain = domainResolver.getDomainNullable();

    if (identity.getPrincipal() instanceof JsonWebToken jwt) {
      // Read on the session, closed by default, before any return (docs/LEDGER_*.md API-268).
      delegated = callerSession.isDelegated();
      if (callerSession.sessionId() != null && callerSession.live().isEmpty()) {
        return; // second lock, should DeviceSessionFilter not have run
      }
      String userIdStr = jwt.getClaim(TokenClaims.USER_ID);
      String domainIdStr = jwt.getClaim(TokenClaims.DOMAIN_ID);
      Long tokenDomainId = domainIdStr != null ? TsidUtils.toLong(domainIdStr) : null;
      // For Garmin devices (or any client with domainId in JWT), use JWT's domainId
      // when HTTP headers don't resolve a domain
      if (domain == null && tokenDomainId != null) {
        domain = domainRepository.findActiveById(tokenDomainId).orElse(null);
      }
      // A token is only worth something on the site that issued it: on another host it opens
      // nothing, not even the account that happens to share its address there.
      if (domain != null && !domain.getId().equals(tokenDomainId)) {
        return;
      }
      // The issuer is the site's URL; a mismatch (a baseUrl edited since) is an anonymous caller,
      // never a 401 that would unpair a device.
      String issuer = jwt.getIssuer();
      if (domain != null && !Issuers.of(domain).equals(issuer)) {
        return;
      }
      // By id, never by the token's email: an address change would otherwise leave every access
      // token still running on the other devices resolving nobody, a 403 no client refreshes on
      // (docs/LEDGER_*.md API-73).
      if (domain != null && userIdStr != null) {
        user =
            userRepository
                .findActiveByIdAndDomain(domain.getId(), TsidUtils.toLong(userIdStr))
                .orElse(null);
        activeUser = user; // the account was just read: no second lookup in getUserNullable()
        activeUserResolved = true;
      }
    } else if (domain != null) {
      // Fallback to cookie-based auth for browser direct requests (downloads, images)
      user = getUserFromRefreshTokenCookie(domain.getId());
      if (user == null) {
        user = getUserFromTileToken(domain.getId());
      }
    }
  }

  /**
   * Third fallback: the signed tile token, for renderers that can carry neither a bearer header nor
   * a cookie.
   *
   * <p>Ordered after the cookie so the browser's behaviour stays bit-for-bit what it was. {@link
   * TileTokenContext} is only ever filled by {@link TileTokenFilter}, itself bound to the methods
   * carrying {@link fr.pedalons.service.security.annotation.TileTokenAuth} — outside those two
   * endpoints this fallback cannot return anything but null.
   */
  @Nullable
  private User getUserFromTileToken(Long domainId) {
    TileTokenClaims claims = tileTokenContext.getClaims();
    if (claims == null) {
      return null;
    }
    // Multi-tenancy: a token minted on one site is worth nothing on another.
    if (!domainId.equals(claims.domainId())) {
      return null;
    }
    delegated = claims.delegated();
    return userRepository.findActiveByIdAndDomain(domainId, claims.userId()).orElse(null);
  }

  @Nullable
  private User getUserFromRefreshTokenCookie(Long domainId) {
    try {
      String refreshToken =
          refreshTokenCookies.read(name -> {
            io.vertx.core.http.Cookie cookie = routingContext.request().getCookie(name);
            return cookie == null ? null : cookie.getValue();
          });
      if (refreshToken == null || refreshToken.isBlank()) {
        return null;
      }
      AuthSession session =
          refreshTokenRotation
              .findReadable(refreshToken)
              .filter(AuthSession::isValid)
              .filter(s -> s.getUser().getDomain().getId().equals(domainId))
              // A cookie is worth something on the site that opened its session only
              // (docs/LEDGER_*.md API-269).
              .filter(s -> Objects.equals(s.getAliasId(), currentAliasId()))
              // Nothing ties a cookie to the site: an application, a Karoo or a Garmin can present
              // its own refresh token here, where no scope filter would ever see it (the filter
              // reads bearer tokens). Their cookie is worth nobody: the caller stays anonymous
              // (docs/LEDGER_*.md API-270). The site's and the app's sessions carry no device
              // client.
              .filter(s -> s.getDeviceClient() == null)
              .orElse(null);
      if (session == null) {
        return null;
      }
      return session.getUser();
    } catch (Exception e) {
      return null;
    }
  }

  private @Nullable Long currentAliasId() {
    ResolvedSite site = domainResolver.getResolvedSiteNullable();
    return site == null ? null : site.aliasId();
  }

  @SuppressWarnings("unchecked")
  @Nullable
  public <T> T getParam(List<Object> params, int i) {
    return (T) params.get(i);
  }

  public Context getContext(List<Object> params) {
    String teamSlug = getParam(params, 0);
    return getContext(teamSlug);
  }

  public Context getContext(@Nullable String teamSlug) {
    Team team = null;
    if (teamSlug != null) {
      team = teamService.getTeam(teamSlug);
    }
    return getContext(team);
  }

  public Context getContext(@Nullable Team team) {
    init();
    User user = getUserNullable();
    TeamRole teamRole = null;
    if (user != null && team != null) {
      // Once per request and per team (docs/LEDGER_*.md API-177).
      teamRole = teamRole(team.getId());
    }
    return new Context(team, user, teamRole);
  }
}
