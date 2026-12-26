package fr.pedalons.service.messaging;

import fr.pedalons.common.Crons;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.jboss.logging.Logger;

/**
 * Deletes the messages older than 24 months (docs/LEDGER_*.md MSG-2, decision D8), private
 * exchanges apart. {@code first_seq} moves past them, so that a client stops asking for them.
 */
@ApplicationScoped
public class MessageRetention {

  private static final Logger LOG = Logger.getLogger(MessageRetention.class);

  static final int MONTHS = 24;
  private static final int BATCH = 100;

  @Inject EntityManager em;

  @Scheduled(
      cron = "0 40 3 * * ?",
      timeZone = Crons.ZONE,
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void purge() {
    long deleted = purge(Instant.now());
    if (deleted > 0) {
      LOG.infof("Messages: %d older than %d months deleted", deleted, MONTHS);
    }
  }

  /** One conversation per transaction. Run twice, or by two backends, it deletes the same. */
  public long purge(Instant now) {
    Timestamp limit = Timestamp.from(now.atZone(ZoneOffset.UTC).minusMonths(MONTHS).toInstant());
    long deleted = 0;
    while (true) {
      List<Long> ids =
          QuarkusTransaction.requiringNew()
              .call(() ->
                  em.createNativeQuery(
                          "select distinct m.conversation_id from messages m"
                              + " join conversations c on c.id = m.conversation_id"
                              + " where m.created_at < :limit and c.kind <> 'PRIVATE'"
                              + " limit :batch",
                          Long.class)
                      .setParameter("limit", limit)
                      .setParameter("batch", BATCH)
                      .getResultList());
      if (ids.isEmpty()) {
        return deleted;
      }
      for (Long id : ids) {
        deleted += QuarkusTransaction.requiringNew().call(() -> purge(id, limit));
      }
    }
  }

  private int purge(Long conversationId, Timestamp limit) {
    em.createNativeQuery(
            "select id from conversations where id = :id for no key update", Long.class)
        .setParameter("id", conversationId)
        .getResultList();
    // The comments taken over, kept in clear for a way back, are older than the messages: theirs
    // too.
    em.createNativeStatement(
            "update comments set content = '' where content <> '' and id in"
                + " (select id from messages where conversation_id = :id and created_at < :limit)")
        .setParameter("id", conversationId)
        .setParameter("limit", limit)
        .execute();
    int deleted =
        em.createNativeStatement(
                "delete from messages where conversation_id = :id and created_at < :limit")
            .setParameter("id", conversationId)
            .setParameter("limit", limit)
            .execute();
    em.createNativeStatement(
            "update conversations c set first_seq = coalesce((select min(m.seq) from messages m"
                + " where m.conversation_id = c.id), c.last_seq + 1) where c.id = :id")
        .setParameter("id", conversationId)
        .execute();
    return deleted;
  }
}
