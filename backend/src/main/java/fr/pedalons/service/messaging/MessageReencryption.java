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
 * Brings every message, and every quote of one in a report, under the current {@code MESSAGES_ENCRYPTION_KEY} while the key is being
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

  /** A table of texts sealed by the key, and what each is bound to beside its own id. */
  private enum Sealed {
    MESSAGES(
        "select id, conversation_id, body, id from messages where id > :after and body is not null",
        "update messages set body = :fresh where id = :id and body = :stored"),
    /** What the reports of a message quote: {@code MessageReports}. */
    QUOTES(
        "select id, team_id, quote, target_id from content_reports where id > :after and quote is"
            + " not null",
        "update content_reports set quote = :fresh where id = :id and quote = :stored");

    final String select;
    final String update;

    Sealed(String select, String update) {
      this.select = select + " order by id limit :batch";
      this.update = update;
    }
  }

  public Result run() {
    Result messages = run(Sealed.MESSAGES);
    Result quotes = run(Sealed.QUOTES);
    return new Result(
        messages.rewritten() + quotes.rewritten(), messages.unreadable() + quotes.unreadable());
  }

  private Result run(Sealed sealed) {
    int rewritten = 0;
    int unreadable = 0;
    long after = Long.MIN_VALUE;
    while (true) {
      long from = after;
      Batch batch = QuarkusTransaction.requiringNew().call(() -> rewriteAfter(sealed, from));
      rewritten += batch.rewritten();
      unreadable += batch.unreadable();
      if (batch.lastId() == from) {
        return new Result(rewritten, unreadable);
      }
      after = batch.lastId();
    }
  }

  private Batch rewriteAfter(Sealed sealed, long after) {
    List<Object[]> rows =
        em.createNativeQuery(sealed.select, Object[].class)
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
        fresh =
            cipher.reencrypted(
                stored, ((Number) row[1]).longValue(), ((Number) row[3]).longValue());
      } catch (RuntimeException e) {
        unreadable++;
        LOG.warnf("%s %d: no key opens it", sealed, lastId);
        continue;
      }
      if (fresh != null) {
        rewritten +=
            em.createNativeStatement(sealed.update)
                .setParameter("fresh", fresh)
                .setParameter("id", lastId)
                .setParameter("stored", stored)
                .execute();
      }
    }
    return new Batch(lastId, rewritten, unreadable);
  }
}
