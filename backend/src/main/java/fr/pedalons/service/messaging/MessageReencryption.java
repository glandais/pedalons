package fr.pedalons.service.messaging;

import fr.pedalons.infrastructure.security.MessageCipher;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.List;
import org.jboss.logging.Logger;

/**
 * Brings every message under the current {@code MESSAGES_ENCRYPTION_KEY} while the key is being
 * changed (docs/LEDGER_*.md MSG-1), as {@code GpsSecretsReencryption} does for the GPS tokens. Does
 * nothing outside a rotation.
 *
 * <p>In batches, by id. A text is replaced only if it is still the one read, which makes the job
 * safe on two backends and beside someone correcting their message. Not a change for the readers:
 * {@code rev} does not move. It handles bytes and hands no text out, hence no access check.
 */
@ApplicationScoped
public class MessageReencryption {

  private static final Logger LOG = Logger.getLogger(MessageReencryption.class);
  static final int BATCH = 200;

  @Inject MessageCipher cipher;
  @Inject EntityManager em;

  /** @param unreadable texts neither key opens */
  public record Result(int rewritten, int unreadable) {}

  private record Batch(long lastId, int rewritten, int unreadable) {}

  @Scheduled(
      every = "10m",
      delayed = "1m",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    if (!cipher.isRotating()) {
      return;
    }
    Result result = run();
    LOG.infof(
        "Message key rotation: %d message(s) rewritten under the current key, %d unreadable",
        result.rewritten(), result.unreadable());
  }

  public Result run() {
    int rewritten = 0;
    int unreadable = 0;
    long after = Long.MIN_VALUE;
    while (true) {
      long from = after;
      Batch batch = QuarkusTransaction.requiringNew().call(() -> rewriteAfter(from));
      rewritten += batch.rewritten();
      unreadable += batch.unreadable();
      if (batch.lastId() == from) {
        return new Result(rewritten, unreadable);
      }
      after = batch.lastId();
    }
  }

  private Batch rewriteAfter(long after) {
    List<Object[]> rows =
        em.createNativeQuery(
                "select id, conversation_id, body from messages"
                    + " where id > :after and body is not null order by id limit :batch",
                Object[].class)
            .setParameter("after", after)
            .setParameter("batch", BATCH)
            .getResultList();
    long lastId = after;
    int rewritten = 0;
    int unreadable = 0;
    for (Object[] row : rows) {
      lastId = ((Number) row[0]).longValue();
      byte[] stored = (byte[]) row[2];
      byte[] fresh;
      try {
        fresh = cipher.reencrypted(stored, ((Number) row[1]).longValue(), lastId);
      } catch (RuntimeException e) {
        unreadable++;
        LOG.warnf("Message %d: no key opens it", lastId);
        continue;
      }
      if (fresh != null) {
        rewritten +=
            em.createNativeStatement(
                    "update messages set body = :fresh where id = :id and body = :stored")
                .setParameter("fresh", fresh)
                .setParameter("id", lastId)
                .setParameter("stored", stored)
                .execute();
      }
    }
    return new Batch(lastId, rewritten, unreadable);
  }
}
