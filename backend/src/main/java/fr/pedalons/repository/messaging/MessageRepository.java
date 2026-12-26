package fr.pedalons.repository.messaging;

import fr.pedalons.domain.messaging.Message;
import fr.pedalons.service.messaging.ReadableConversation;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * The messages, for a caller already allowed to read them (docs/LEDGER_*.md MSG-1).
 *
 * <p><b>Every read takes a {@link ReadableConversation}</b>, which only {@code ConversationAccess}
 * makes: a query without the access check does not compile. Not a Panache repository, whose
 * inherited {@code findById} and {@code listAll} would be a way around it.
 */
@ApplicationScoped
public class MessageRepository {

  @Inject EntityManager em;

  /** What changed after {@code sinceRev}, in the order of the changes, {@code limit} at most. */
  public List<Message> findChangedSince(
      ReadableConversation conversation, long sinceRev, int limit) {
    return em.createQuery(
            "select m from Message m left join fetch m.author where m.conversation.id = :id"
                + " and m.rev > :sinceRev and m.seq >= :firstSeq order by m.rev",
            Message.class)
        .setParameter("id", conversation.id())
        .setParameter("sinceRev", sinceRev)
        .setParameter("firstSeq", conversation.firstVisibleSeq())
        .setMaxResults(limit)
        .getResultList();
  }

  /** The {@code limit} messages before {@code beforeSeq}, the most recent first. */
  public List<Message> findBefore(ReadableConversation conversation, long beforeSeq, int limit) {
    return em.createQuery(
            "select m from Message m left join fetch m.author where m.conversation.id = :id"
                + " and m.seq < :beforeSeq and m.seq >= :firstSeq order by m.seq desc",
            Message.class)
        .setParameter("id", conversation.id())
        .setParameter("beforeSeq", beforeSeq)
        .setParameter("firstSeq", conversation.firstVisibleSeq())
        .setMaxResults(limit)
        .getResultList();
  }

  public Optional<Message> findById(ReadableConversation conversation, Long messageId) {
    return em.createQuery(
            "select m from Message m where m.conversation.id = :id and m.id = :messageId"
                + " and m.seq >= :firstSeq",
            Message.class)
        .setParameter("id", conversation.id())
        .setParameter("messageId", messageId)
        .setParameter("firstSeq", conversation.firstVisibleSeq())
        .getResultStream()
        .findFirst();
  }

  /** The message this author's device already sent under this id. */
  public Optional<Message> findSent(
      ReadableConversation conversation, Long authorId, UUID clientId) {
    return em.createQuery(
            "select m from Message m where m.conversation.id = :id and m.author.id = :authorId"
                + " and m.clientId = :clientId",
            Message.class)
        .setParameter("id", conversation.id())
        .setParameter("authorId", authorId)
        .setParameter("clientId", clientId)
        .getResultStream()
        .findFirst();
  }

  public void insert(Message message) {
    em.persist(message);
  }
}
