package fr.pedalons.util;

import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.auth.JwtService;
import fr.pedalons.service.device.DeviceJwtService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.jspecify.annotations.Nullable;

/**
 * Access tokens for tests (docs/LEDGER_*.md API-268): a token names a session, so each one is made
 * from a real {@link AuthSession}, as the server does. The site's token of a user reuses the
 * session it has opened since the last {@link #reset()}, so that two tokens of the same user name
 * the same session, like a login and its refreshes.
 */
@ApplicationScoped
public class TestTokens {

  @Inject JwtService jwtService;
  @Inject DeviceJwtService deviceJwtService;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject UserRepository userRepository;

  private final Map<Long, AuthSession> siteSessions = new ConcurrentHashMap<>();

  /** A token of the site (or the app) for {@code user}, on a live session of the site. */
  @Transactional
  public String site(User user) {
    User attached = userRepository.findById(user.getId());
    // The object kept from the first call, not read again: a second token costs no more entity
    // loads than the first, which the query-count tests measure with the request.
    AuthSession session = siteSessions.get(attached.getId());
    if (session == null || !authSessionRepository.isLive(session.getId())) {
      session = newSession(attached, null);
      siteSessions.put(attached.getId(), session);
    }
    return jwtService.generateAccessToken(attached, session);
  }

  /**
   * A token of a new live session opened through the central sign-in of the alias, bound to it
   * (docs/LEDGER_*.md API-269): worth something on that alias only.
   */
  @Transactional
  public String forAlias(User user, Long aliasId) {
    User attached = userRepository.findById(user.getId());
    AuthSession session = newSession(attached, null);
    session.setAliasId(aliasId);
    authSessionRepository.persistAndFlush(session);
    return jwtService.generateAccessToken(attached, session);
  }

  /** A token of a paired device or an application, on a new session held by {@code deviceClient}. */
  @Transactional
  public String device(User user, String deviceClient) {
    User attached = userRepository.findById(user.getId());
    return deviceJwtService.generateAccessToken(attached, newSession(attached, deviceClient));
  }

  /**
   * A token of a new live session an application opened through OAuth (docs/LEDGER_*.md API-270),
   * holding {@code scopes} as they are, with no closure under the ladder: a test says exactly what
   * the session holds. A null set is the session of the previous release, which reads as every
   * scope.
   */
  @Transactional
  public String forApplication(User user, String clientId, @Nullable Set<OAuthScope> scopes) {
    User attached = userRepository.findById(user.getId());
    AuthSession session = newSession(attached, "oauth:" + clientId);
    session.setScope(scopes == null ? null : OAuthScope.format(scopes));
    authSessionRepository.persistAndFlush(session);
    return deviceJwtService.generateAccessToken(attached, session);
  }

  /** A token naming {@code session}, whoever it belongs to. */
  @Transactional
  public String forSession(User user, AuthSession session) {
    User attached = userRepository.findById(user.getId());
    AuthSession managed = authSessionRepository.findById(session.getId());
    return jwtService.generateAccessToken(attached, managed);
  }

  /** A new live session of {@code user}, held by {@code deviceClient} — null for the site's own. */
  @Transactional
  public AuthSession newSession(User user, @Nullable String deviceClient) {
    AuthSession session =
        new AuthSession(
            authSessionRepository.getEntityManager().getReference(User.class, user.getId()),
            TokenUtils.hashToken("refresh-" + UUID.randomUUID()),
            Instant.now().plus(Duration.ofDays(30)));
    session.setDeviceClient(deviceClient);
    authSessionRepository.persistAndFlush(session);
    return session;
  }

  /** Forgets the sessions of the previous test: call after the tables are emptied. */
  public void reset() {
    siteSessions.clear();
  }
}
