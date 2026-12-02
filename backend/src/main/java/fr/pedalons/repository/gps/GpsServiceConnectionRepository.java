package fr.pedalons.repository.gps;

import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.enums.GpsOAuthVersion;
import fr.pedalons.enums.GpsServiceType;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class GpsServiceConnectionRepository implements PanacheRepository<GpsServiceConnection> {

  public Optional<GpsServiceConnection> findByUserAndService(
      Long userId, GpsServiceType serviceType) {
    return find("user.id = ?1 and serviceType = ?2", userId, serviceType).firstResultOptional();
  }

  /**
   * Ids of Garmin connections still on OAuth 1.0a whose domain's credential is active, OAuth 2.0
   * and holds the legacy consumer secret — what the token exchange converts (docs/LEDGER_*.md
   * API-61). The connections already marked to reconnect and those of {@code skip} are left out.
   * One query, whatever the number of domains.
   */
  public List<Long> findConvertibleGarminIds(int limit, Collection<Long> skip) {
    var query =
        getEntityManager()
            .createQuery(
                "select c.id from GpsServiceConnection c, DomainGpsCredential d"
                    + " where c.serviceType = :garmin and c.accessTokenSecretEncrypted is not null"
                    + " and c.syncReconnectRequiredAt is null"
                    + " and d.serviceType = :garmin and d.domain.id = c.user.domain.id"
                    + " and d.active = true and d.oauthVersion = :oauth2"
                    + " and d.legacyOauth1SecretEncrypted is not null"
                    + (skip.isEmpty() ? "" : " and c.id not in :skip")
                    + " order by c.id",
                Long.class)
            .setParameter("garmin", GpsServiceType.GARMIN)
            .setParameter("oauth2", GpsOAuthVersion.OAUTH2)
            .setMaxResults(limit);
    if (!skip.isEmpty()) {
      query.setParameter("skip", skip);
    }
    return query.getResultList();
  }

  public List<GpsServiceConnection> findByUser(Long userId) {
    return find("user.id = ?1", userId).list();
  }

  /**
   * The route sync stops for this connection until a reconnection (docs/LEDGER_*.md API-120). A
   * bulk update, not a version bump: the worker writes it while an endpoint may hold the entity.
   */
  public int markSyncReconnectRequired(Long connectionId, Instant now) {
    return update(
        "syncReconnectRequiredAt = ?2 where id = ?1 and syncReconnectRequiredAt is null",
        connectionId,
        now);
  }

  /**
   * A reconnection lifts every stop of the route sync: fresh tokens, a fresh consent. A bulk update
   * like the two that set them — the entity never writes these columns.
   */
  public int clearSyncBlocks(Long connectionId) {
    return update(
        "syncReconnectRequiredAt = null, syncPausedUntil = null where id = ?1", connectionId);
  }

  /** After a 429: no sync call for this connection before {@code until}. */
  public int pauseSync(Long connectionId, Instant until) {
    return update(
        "syncPausedUntil = ?2 where id = ?1"
            + " and (syncPausedUntil is null or syncPausedUntil < ?2)",
        connectionId,
        until);
  }
}
