package fr.pedalons.repository.messaging;

import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.service.messaging.ReadableConversation;
import fr.pedalons.service.messaging.WritableConversation;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

/**
 * The conversations and their two counters (docs/LEDGER_*.md MSG-1).
 *
 * <p>{@code last_seq} numbers the messages, {@code last_rev} the changes. Both are given out under
 * the row's lock, held until the commit: numbers become visible in their own order, so a reader who
 * saw {@code n} has seen everything before it. A sequence, or a TSID, would not promise that: a
 * number drawn first may commit last, and a client past it would never ask for it again.
 */
@ApplicationScoped
public class ConversationRepository implements PanacheRepository<Conversation> {

  /** What the counters are at the instant of the read. */
  public record Head(long firstSeq, long lastSeq, long lastRev) {}

  /** The numbers given to one change. */
  public record Numbers(long seq, long rev) {}

  /** In this domain only. Grants nothing: see {@code ConversationAccess}. */
  public Optional<Conversation> findByDomainAndId(Long domainId, Long id) {
    return find("domain.id = ?1 and id = ?2", domainId, id).firstResultOptional();
  }

  public Optional<Conversation> findByNaturalKey(Long domainId, String naturalKey) {
    return find("domain.id = ?1 and naturalKey = ?2", domainId, naturalKey).firstResultOptional();
  }

  /**
   * The counters, from the database rather than from a loaded entity. Read it <b>before</b> the
   * messages it is returned with: a change committed in between is then in the answer and asked for
   * again, where the other order would skip it for good.
   */
  public Head head(ReadableConversation conversation) {
    Object[] row =
        getEntityManager()
            .createNativeQuery(
                "select first_seq, last_seq, last_rev from conversations where id = :id",
                Object[].class)
            .setParameter("id", conversation.id())
            .getSingleResult();
    return new Head(asLong(row[0]), asLong(row[1]), asLong(row[2]));
  }

  /**
   * Locks the conversation for a change until the end of the transaction, and returns its state: it
   * may have been closed since the access check. {@code NO KEY UPDATE}, so that a reader's bookmark,
   * whose foreign key takes a share lock, does not wait for a sender.
   */
  public ConversationState lock(ReadableConversation conversation) {
    return ConversationState.valueOf(
        getEntityManager()
            .createNativeQuery(
                "select state from conversations where id = :id for no key update", String.class)
            .setParameter("id", conversation.id())
            .getSingleResult());
  }

  /** The numbers of a new message. The caller holds the lock. */
  public Numbers advanceForMessage(WritableConversation conversation, Instant now) {
    Object[] row =
        getEntityManager()
            .createNativeQuery(
                """
                update conversations
                set last_seq = last_seq + 1, last_rev = last_rev + 1, last_message_at = :now
                where id = :id
                returning last_seq, last_rev
                """,
                Object[].class)
            .setParameter("id", conversation.id())
            .setParameter("now", Timestamp.from(now))
            .getSingleResult();
    return new Numbers(asLong(row[0]), asLong(row[1]));
  }

  /** The number of a change to a message already there. The caller holds the lock. */
  public long advanceForChange(ReadableConversation conversation) {
    return getEntityManager()
        .createNativeQuery(
            "update conversations set last_rev = last_rev + 1 where id = :id returning last_rev",
            Long.class)
        .setParameter("id", conversation.id())
        .getSingleResult();
  }

  private static long asLong(Object value) {
    return ((Number) value).longValue();
  }
}
