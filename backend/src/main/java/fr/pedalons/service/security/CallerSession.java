package fr.pedalons.service.security;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.LiveSession;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.TokenClaims;
import io.quarkus.security.identity.SecurityIdentity;
import jakarta.enterprise.context.RequestScoped;
import jakarta.inject.Inject;
import java.util.Optional;
import org.eclipse.microprofile.jwt.JsonWebToken;
import org.jspecify.annotations.Nullable;

/**
 * The session behind the request's access token, read from the database once per request
 * (docs/LEDGER_*.md API-268): a logout, a revocation or an expiry ends the token at once, and
 * whether the caller is delegated is read here, never from the token.
 */
@RequestScoped
public class CallerSession {

  @Inject SecurityIdentity identity;

  @Inject AuthSessionRepository authSessionRepository;

  @Inject DomainResolver domainResolver;

  private boolean resolved;
  private @Nullable LiveSession live;

  /** The token's session id ({@code sid}), null without a bearer JWT or for a legacy site token. */
  public @Nullable Long sessionId() {
    if (!(identity.getPrincipal() instanceof JsonWebToken jwt)) {
      return null;
    }
    String sid = jwt.getClaim(TokenClaims.SESSION);
    return sid == null ? null : TsidUtils.toLong(sid);
  }

  /** The session, if it is still live and belongs to the token's user; looked up once per request. */
  public Optional<LiveSession> live() {
    if (!resolved) {
      Long sessionId = sessionId();
      if (sessionId != null && identity.getPrincipal() instanceof JsonWebToken jwt) {
        String userId = jwt.getClaim(TokenClaims.USER_ID);
        if (userId != null) {
          live =
              authSessionRepository
                  .findLive(sessionId, TsidUtils.toLong(userId))
                  .filter(this::onItsOwnAlias)
                  .orElse(null);
        }
      }
      resolved = true;
    }
    return Optional.ofNullable(live);
  }

  /**
   * A session opened through an alias's central sign-in is alive on that alias only (docs/LEDGER_*.md
   * API-269): its token names the parent domain, which every host of the domain accepts, so the
   * binding is read here. One way: a session without an alias is not touched, on any host.
   */
  private boolean onItsOwnAlias(LiveSession session) {
    if (session.aliasId() == null) {
      return true;
    }
    ResolvedSite site = domainResolver.getResolvedSiteNullable();
    return site != null && session.aliasId().equals(site.aliasId());
  }

  /**
   * Closed by default: a token naming a session that is gone counts as delegated. So does any token
   * of the previous form that names a session at all — that form only ever put {@code sid} on a
   * device's or an application's token, whatever the row says today.
   */
  public boolean isDelegated() {
    if (sessionId() == null) {
      return false;
    }
    if (identity.getPrincipal() instanceof JsonWebToken jwt
        && Issuers.LEGACY.equals(jwt.getIssuer())) {
      return true;
    }
    return live().map(l -> l.deviceClient() != null).orElse(true);
  }
}
