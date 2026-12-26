package fr.pedalons.repository.messaging;

import fr.pedalons.domain.messaging.Message;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.service.messaging.ReadableConversation;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * The messages, for a caller already allowed to read them (docs/LEDGER_*.md MSG-1).
 *
 * <p><b>Every read takes a {@link ReadableConversation}</b>, which only {@code ConversationAccess}
 * makes: a query without the access check does not compile. The few that take none answer with a
 * number, an id, or the message a report is about. Not a Panache repository, whose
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

  /** The message holding this place. */
  public Optional<Message> findBySeq(ReadableConversation conversation, long seq) {
    return em.createQuery(
            "select m from Message m where m.conversation.id = :id and m.seq = :seq"
                + " and m.seq >= :firstSeq",
            Message.class)
        .setParameter("id", conversation.id())
        .setParameter("seq", seq)
        .setParameter("firstSeq", conversation.firstVisibleSeq())
        .getResultStream()
        .findFirst();
  }

  /** The last message of each of these conversations, by conversation, in one query. */
  public Map<Long, Message> findLast(Collection<ReadableConversation> conversations) {
    Map<Long, Message> last = new HashMap<>();
    if (!conversations.isEmpty()) {
      em.createQuery(
              "select m from Message m join fetch m.conversation c left join fetch m.author"
                  + " where c.id in (:ids) and m.seq = c.lastSeq",
              Message.class)
          .setParameter("ids", conversations.stream().map(ReadableConversation::id).toList())
          .getResultList()
          .forEach(message -> last.put(message.getConversation().getId(), message));
    }
    return last;
  }

  /** How many messages this person sent since, wherever: the ceiling on sending. */
  public long countSentSince(Long authorId, Instant since) {
    return em.createQuery(
            "select count(m) from Message m where m.author.id = :authorId"
                + " and m.createdAt > :since",
            Long.class)
        .setParameter("authorId", authorId)
        .setParameter("since", since)
        .getSingleResult();
  }

  /**
   * Takes the text out of the comment this message was taken over from, kept for a way back while
   * the team tries the messaging out: what someone deletes must not stay readable there.
   */
  public void eraseOriginalComment(Long messageId) {
    em.createNativeStatement("update comments set content = '' where id = :id")
        .setParameter("id", messageId)
        .execute();
  }

  // ------------------------------------------------------ without a reader: numbers, never a text

  /** The conversation a message is in, on this site; grants nothing. */
  public Optional<Long> findConversationId(Long domainId, Long messageId) {
    return em.createQuery(
            "select m.conversation.id from Message m where m.id = :id"
                + " and m.conversation.domain.id = :domainId",
            Long.class)
        .setParameter("id", messageId)
        .setParameter("domainId", domainId)
        .getResultStream()
        .findFirst();
  }

  /**
   * The messages a moderation queue decides about: who moderates may not be a reader, so the caller
   * ({@code MessageReports}) never opens their text (D4).
   */
  public List<Message> findReported(Long domainId, Collection<Long> messageIds) {
    if (messageIds.isEmpty()) {
      return List.of();
    }
    return em.createQuery(
            "select m from Message m join fetch m.conversation c left join fetch c.teamEntity"
                + " where m.id in (:ids) and c.domain.id = :domainId",
            Message.class)
        .setParameter("ids", messageIds)
        .setParameter("domainId", domainId)
        .getResultList();
  }

  /**
   * How many messages the discussion of each of these rides, in a team that has messaging, holds —
   * what their {@code commentCount} becomes. A ride without any is absent.
   */
  public Map<Long, Integer> countInDiscussions(Long domainId, Collection<Long> rideIds) {
    Map<Long, Integer> counts = new HashMap<>();
    if (!rideIds.isEmpty()) {
      em.createQuery(
              "select c.teamEntity.id, count(m.id) from Conversation c"
                  + " left join Message m on m.conversation.id = c.id and m.deletedAt is null"
                  + " where c.teamEntity.id in (:ids) and c.domain.id = :domainId"
                  + " and c.readPolicy = :team and c.team.messagingEnabledAt is not null"
                  + " group by c.teamEntity.id",
              Object[].class)
          .setParameter("ids", rideIds)
          .setParameter("domainId", domainId)
          .setParameter("team", ConversationReadPolicy.TEAM)
          .getResultList()
          .forEach(row -> counts.put((Long) row[0], ((Number) row[1]).intValue()));
    }
    return counts;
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
