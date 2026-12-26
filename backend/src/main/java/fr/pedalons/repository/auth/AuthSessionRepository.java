package fr.pedalons.repository.auth;

import fr.pedalons.domain.auth.AuthSession;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class AuthSessionRepository implements PanacheRepository<AuthSession> {

  public Optional<AuthSession> findByRefreshTokenHash(String refreshTokenHash) {
    return find("refreshTokenHash = ?1 and revoked = false", refreshTokenHash)
        .firstResultOptional();
  }

  /** The session whose token was {@code refreshTokenHash} before its last rotation. */
  public Optional<AuthSession> findByPreviousRefreshTokenHash(String refreshTokenHash) {
    return find("previousRefreshTokenHash = ?1 and revoked = false", refreshTokenHash)
        .firstResultOptional();
  }

  /**
   * Replaces the session's token, keeping the one presented as the previous token. Conditional on
   * the session still holding {@code presentedHash}: of two refreshes racing with the same token,
   * exactly one rotates (0 is returned to the other), and none overwrites a concurrent revocation.
   */
  public int rotate(Long sessionId, String presentedHash, String nextHash) {
    return update(
        "refreshTokenHash = ?3, previousRefreshTokenHash = ?2, rotatedAt = instant,"
            + " lastUsedAt = instant"
            + " where id = ?1 and refreshTokenHash = ?2 and revoked = false",
        sessionId,
        presentedHash,
        nextHash);
  }

  /**
   * Replaces the session's token once more from its previous one, which stays the previous token and
   * starts a new grace: the client whose refresh response was lost (docs/LEDGER_*.md API-94).
   * Conditional on the session still holding both {@code previousHash} and {@code currentHash}: of
   * two refreshes racing with the same previous token, exactly one rotates (0 is returned to the
   * other), and none overwrites a concurrent rotation or revocation.
   */
  public int rotateFromPrevious(
      Long sessionId, String previousHash, String currentHash, String nextHash) {
    return update(
        "refreshTokenHash = ?4, rotatedAt = instant, lastUsedAt = instant"
            + " where id = ?1 and previousRefreshTokenHash = ?2 and refreshTokenHash = ?3"
            + " and revoked = false",
        sessionId,
        previousHash,
        currentHash,
        nextHash);
  }

  public List<AuthSession> findActiveByUserId(Long userId) {
    return find("user.id = ?1 and revoked = false", userId).list();
  }

  /** The live sessions opened by a device pairing (docs/LEDGER_*.md API-64), newest first. */
  public List<AuthSession> findActiveDevicesByUserId(Long userId) {
    return list(
        "user.id = ?1 and deviceClient is not null and revoked = false"
            + " and expiresAt > instant order by createdAt desc",
        userId);
  }

  /** Whether the session is neither revoked nor expired — a device's, checked on every request. */
  public boolean isLive(Long sessionId) {
    return count("id = ?1 and revoked = false and expiresAt > instant", sessionId) > 0;
  }

  /**
   * Those of {@code sessionIds} that are neither revoked nor expired, the same rule as {@link
   * #isLive} (a session that no longer exists is absent): one query for all of them
   * (docs/LEDGER_*.md API-274).
   */
  public Set<Long> findLiveIds(Collection<Long> sessionIds) {
    if (sessionIds.isEmpty()) {
      return Set.of();
    }
    return new HashSet<>(
        getEntityManager()
            .createQuery(
                "select s.id from AuthSession s where s.id in :ids and s.revoked = false"
                    + " and s.expiresAt > instant",
                Long.class)
            .setParameter("ids", sessionIds)
            .getResultList());
  }

  /**
   * The session an access token names, if it is live and belongs to {@code userId}: one primary-key
   * lookup per request (docs/LEDGER_*.md API-268).
   */
  public Optional<LiveSession> findLive(Long sessionId, Long userId) {
    return getEntityManager()
        .createQuery(
            "select new fr.pedalons.repository.auth.LiveSession(s.id, s.deviceClient, s.aliasId,"
                + " s.scope, s.authTime, s.createdAt) from AuthSession s where s.id = :id and"
                + " s.user.id = :userId and"
                + " s.revoked = false and s.expiresAt > instant",
            LiveSession.class)
        .setParameter("id", sessionId)
        .setParameter("userId", userId)
        .getResultStream()
        .findFirst();
  }

  /** Ends every session opened through an alias's central sign-in (docs/LEDGER_*.md API-269). */
  public int revokeByAlias(Long aliasId) {
    return update(
        "revoked = true, revokedAt = instant where aliasId = ?1 and revoked = false", aliasId);
  }

  /** Revokes a device session of this user; 0 when it is not one (or no longer live). */
  public int revokeDevice(Long sessionId, Long userId) {
    return update(
        "revoked = true, revokedAt = instant where id = ?1 and user.id = ?2"
            + " and deviceClient is not null and revoked = false",
        sessionId,
        userId);
  }

  /**
   * Records a use of the session with a bulk update of {@code lastUsedAt} alone, so concurrent
   * refreshes never conflict and never overwrite a concurrent revocation.
   */
  public int markUsed(Long sessionId) {
    return update("lastUsedAt = instant where id = ?1", sessionId);
  }

  public int revokeAllByUserId(Long userId) {
    return update(
        "revoked = true, revokedAt = instant where user.id = ?1 and revoked = false", userId);
  }

  /** Every session ever recorded for a user, revoked ones included — for the GDPR data export. */
  public List<AuthSession> findAllByUserId(Long userId) {
    return list("user.id = ?1 order by createdAt", userId);
  }

  public long deleteExpiredSessions() {
    return delete("expiresAt < instant or revoked = true");
  }

  /** Ends every access an application opened (docs/LEDGER_*.md API-201); {@code deviceClient} is {@code oauth:<client_id>}. */
  public int revokeOAuthClient(String deviceClient) {
    return update(
        "revoked = true, revokedAt = instant where deviceClient = ?1 and revoked = false",
        deviceClient);
  }

  /**
   * Distinct members holding a live access per {@code deviceClient}: one query for a whole page.
   * A device client with no live access is absent from the map.
   */
  public Map<String, Long> countLiveMembersByDeviceClient(Collection<String> deviceClients) {
    if (deviceClients.isEmpty()) {
      return Map.of();
    }
    Map<String, Long> counts = new HashMap<>();
    getEntityManager()
        .createQuery(
            "select s.deviceClient, count(distinct s.user.id) from AuthSession s"
                + " where s.deviceClient in :c and s.revoked = false and s.expiresAt > :now"
                + " group by s.deviceClient",
            Object[].class)
        .setParameter("c", deviceClients)
        .setParameter("now", Instant.now())
        .getResultList()
        .forEach(row -> counts.put((String) row[0], (Long) row[1]));
    return counts;
  }

  /**
   * Ends the accesses a member gave one application (docs/LEDGER_*.md API-270); {@code deviceClient}
   * is {@code oauth:<client_id>}. Returns how many were live.
   */
  public int revokeUserOAuthClient(Long userId, String deviceClient) {
    return update(
        "revoked = true, revokedAt = instant where user.id = ?1 and deviceClient = ?2"
            + " and revoked = false",
        userId,
        deviceClient);
  }

  /**
   * Revokes the application accesses whose client is not one declared on the member's domain:
   * what the previous release opened during an update or a rollback (docs/LEDGER_*.md API-201).
   * A client_id holding {@code :} is never swept: it is an internal client's, built in or read from
   * a document, which is in no table (docs/LEDGER_*.md API-269, API-307).
   */
  public int revokeOrphanOAuthSessions() {
    return getEntityManager()
        .createNativeQuery(
            "update auth_sessions s set revoked = true, revoked_at = now()"
                + " where s.revoked = false and starts_with(s.device_client, 'oauth:')"
                + " and not exists (select 1 from oauth_clients c join users u on u.id = s.user_id"
                + " where c.client_id = substr(s.device_client, 7) and c.domain_id = u.domain_id)"
                + " and position(':' in substr(s.device_client, 7)) = 0")
        .executeUpdate();
  }

  /** The scopes of the live accesses a member holds for one client; a null is every scope. */
  public List<@Nullable String> liveScopesOf(Long userId, String deviceClient) {
    return getEntityManager()
        .createQuery(
            "select s.scope from AuthSession s where s.user.id = :u and s.deviceClient = :c"
                + " and s.revoked = false and s.expiresAt > :now",
            String.class)
        .setParameter("u", userId)
        .setParameter("c", deviceClient)
        .setParameter("now", Instant.now())
        .getResultList();
  }

  /**
   * The applications in no table holding a live access, per domain (docs/LEDGER_*.md API-307):
   * device_client, domain id, distinct members, last use; the most recently used first.
   */
  public List<Object[]> liveUnregisteredClients(@Nullable Long domainId, int page, int size) {
    return getEntityManager()
        .createNativeQuery(
            "select s.device_client, u.domain_id, count(distinct s.user_id),"
                + " max(coalesce(s.last_used_at, s.created_at)) as last_used,"
                + " max(s.client_name)"
                + UNREGISTERED_FROM
                + " group by u.domain_id, s.device_client order by last_used desc,"
                + " s.device_client, u.domain_id",
            Object[].class)
        .setParameter("d", domainId)
        .setParameter("now", Instant.now())
        .setFirstResult(page * size)
        .setMaxResults(size)
        .getResultList();
  }

  public long countLiveUnregisteredClients(@Nullable Long domainId) {
    return ((Number)
            getEntityManager()
                .createNativeQuery(
                    "select count(*) from (select 1"
                        + UNREGISTERED_FROM
                        + " group by u.domain_id, s.device_client) t")
                .setParameter("d", domainId)
                .setParameter("now", Instant.now())
                .getSingleResult())
        .longValue();
  }

  private static final String UNREGISTERED_FROM =
      " from auth_sessions s join users u on u.id = s.user_id"
          + " where s.revoked = false and s.expires_at > :now"
          + " and starts_with(s.device_client, 'oauth:')"
          + " and position(':' in substr(s.device_client, 7)) > 0"
          + " and (cast(:d as bigint) is null or u.domain_id = :d)";

  /** Ends the accesses every member of one domain holds for a client; {@code deviceClient} is {@code oauth:<client_id>}. */
  public int revokeOAuthClientInDomain(Long domainId, String deviceClient) {
    return getEntityManager()
        .createNativeQuery(
            "update auth_sessions s set revoked = true, revoked_at = now()"
                + " where s.revoked = false and s.device_client = :c"
                + " and s.user_id in (select u.id from users u where u.domain_id = :d)")
        .setParameter("c", deviceClient)
        .setParameter("d", domainId)
        .executeUpdate();
  }
}
