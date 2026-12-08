package fr.pedalons.service.gps;

import fr.pedalons.infrastructure.security.TokenEncryptionService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.List;
import org.jboss.logging.Logger;

/**
 * Brings every secret stored in the database under the current {@code ENCRYPTION_KEY} while the key
 * is being changed (docs/LEDGER_*.md AUD-10): the members' tokens at the GPS services, which the
 * automatic sync uses all the time, and the client secrets of each domain, which nothing else would
 * ever rewrite. Does nothing without a second key, hence nothing outside a rotation.
 *
 * <p>Each value is replaced only if it is still the one read: a token refreshed meanwhile is already
 * under the current key. That also makes the job safe on two backends at once.
 */
@ApplicationScoped
public class GpsSecretsReencryption {

  private static final Logger LOG = Logger.getLogger(GpsSecretsReencryption.class);

  /** Every column {@link TokenEncryptionService} writes. */
  private record Secret(String table, String column) {}

  private static final List<Secret> SECRETS =
      List.of(
          new Secret("gps_service_connections", "access_token_encrypted"),
          new Secret("gps_service_connections", "refresh_token_encrypted"),
          new Secret("domain_gps_credentials", "client_secret_encrypted"));

  @Inject TokenEncryptionService encryptionService;
  @Inject EntityManager em;

  /** @param unreadable values neither key opens: lost before this rotation, or a wrong second key */
  public record Result(int rewritten, int unreadable) {}

  @Scheduled(every = "10m", delayed = "1m")
  void tick() {
    if (!encryptionService.isRotating()) {
      return;
    }
    Result result = run();
    LOG.infof(
        "Encryption key rotation: %d secret(s) rewritten under the current key, %d unreadable",
        result.rewritten(), result.unreadable());
  }

  public Result run() {
    int rewritten = 0;
    int unreadable = 0;
    for (Secret secret : SECRETS) {
      for (Long id : ids(secret)) {
        try {
          if (QuarkusTransaction.requiringNew().call(() -> rewrite(secret, id))) {
            rewritten++;
          }
        } catch (RuntimeException e) {
          unreadable++;
          LOG.warnf("%s.%s of row %d: no key opens it", secret.table(), secret.column(), id);
        }
      }
    }
    return new Result(rewritten, unreadable);
  }

  private List<Long> ids(Secret secret) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createNativeQuery(
                    "select id from "
                        + secret.table()
                        + " where "
                        + secret.column()
                        + " is not null",
                    Long.class)
                .getResultList());
  }

  private boolean rewrite(Secret secret, Long id) {
    byte[] stored =
        em.createNativeQuery(
                "select " + secret.column() + " from " + secret.table() + " where id = :id",
                byte[].class)
            .setParameter("id", id)
            .getResultStream()
            .findFirst()
            .orElse(null);
    byte[] fresh = stored == null ? null : encryptionService.reencrypted(stored);
    if (fresh == null) {
      return false;
    }
    return em.createNativeStatement(
                "update %1$s set %2$s = :fresh where id = :id and %2$s = :stored"
                    .formatted(secret.table(), secret.column()))
            .setParameter("fresh", fresh)
            .setParameter("id", id)
            .setParameter("stored", stored)
            .execute()
        == 1;
  }
}
