package fr.pedalons.repository.messaging;

import io.hypersistence.tsid.TSID;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

/** The queue of the pushes about messages (docs/LEDGER_*.md MSG-2). */
@ApplicationScoped
public class ConversationPushRepository {

  @Inject EntityManager em;

  /** A push taken off the queue. */
  public record Due(
      long conversationId, long userId, long authorId, long fromSeq, long toSeq, boolean reply) {}

  /**
   * Queues a push for this person, or adds this message to the one already waiting, whose time does
   * not move: a lively conversation must not hold it back for ever.
   */
  public void queue(
      long conversationId, long userId, long authorId, long seq, boolean reply, Instant dueAt) {
    em.createNativeStatement(
            """
            insert into conversation_pushes
              (id, conversation_id, user_id, author_id, from_seq, to_seq, reply, due_at)
            values (:id, :conversationId, :userId, :authorId, :seq, :seq, :reply, :dueAt)
            on conflict (conversation_id, user_id) do update
              set author_id = excluded.author_id, to_seq = excluded.to_seq, reply = excluded.reply
            """)
        .setParameter("id", TSID.Factory.getTsid().toLong())
        .setParameter("conversationId", conversationId)
        .setParameter("userId", userId)
        .setParameter("authorId", authorId)
        .setParameter("seq", seq)
        .setParameter("reply", reply)
        .setParameter("dueAt", Timestamp.from(dueAt))
        .execute();
  }

  /**
   * Takes the pushes due off the queue. Two backends never take the same one, and one lost to a
   * crash is a push less: the message is in the conversation all the same.
   */
  public List<Due> take(Instant now, int limit) {
    return em
        .createNativeQuery(
            """
            delete from conversation_pushes where id in
              (select id from conversation_pushes where due_at <= :now
               order by due_at limit :limit for update skip locked)
            returning conversation_id, user_id, author_id, from_seq, to_seq, reply
            """,
            Object[].class)
        .setParameter("now", Timestamp.from(now))
        .setParameter("limit", limit)
        .getResultList()
        .stream()
        .map(row ->
            new Due(
                ((Number) row[0]).longValue(),
                ((Number) row[1]).longValue(),
                ((Number) row[2]).longValue(),
                ((Number) row[3]).longValue(),
                ((Number) row[4]).longValue(),
                (Boolean) row[5]))
        .toList();
  }

  /** The person reads it: nothing left to push. */
  public void cancelRead(long conversationId, long userId, long seq) {
    em.createNativeStatement(
            "delete from conversation_pushes where conversation_id = :conversationId"
                + " and user_id = :userId and to_seq <= :seq")
        .setParameter("conversationId", conversationId)
        .setParameter("userId", userId)
        .setParameter("seq", seq)
        .execute();
  }
}
