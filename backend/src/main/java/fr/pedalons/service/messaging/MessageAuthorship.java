package fr.pedalons.service.messaging;

import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.infrastructure.security.MessageCipher;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.service.change.MessageSignal;
import fr.pedalons.service.change.PostgresNotifier;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/** What one person wrote, wherever: their export and their erasure (docs/LEDGER_*.md MSG-2). */
@ApplicationScoped
public class MessageAuthorship {

  @Inject EntityManager em;
  @Inject MessageCipher cipher;
  @Inject ConversationRepository conversationRepository;
  @Inject MessageReports reports;
  @Inject PostgresNotifier notifier;

  /** One of their messages; never what others answered. */
  public record Written(
      Long id, @Nullable String onRide, @Nullable String team, String text, Instant sentAt) {}

  @Transactional
  public List<Written> writtenBy(Long domainId, Long userId) {
    List<Message> messages =
        em.createQuery(
                "select m from Message m join fetch m.conversation c left join fetch c.team"
                    + " left join fetch c.teamEntity where m.author.id = :userId"
                    + " and c.domain.id = :domainId and m.body is not null order by m.createdAt",
                Message.class)
            .setParameter("userId", userId)
            .setParameter("domainId", domainId)
            .getResultList();
    List<Written> written = new ArrayList<>();
    for (Message message : messages) {
      Conversation conversation = message.getConversation();
      byte[] body = message.getBody();
      if (body != null) {
        written.add(
            new Written(
                message.getId(),
                conversation.getTeamEntity() == null
                    ? null
                    : conversation.getTeamEntity().getName(),
                conversation.getTeam() == null ? null : conversation.getTeam().getName(),
                cipher.decrypt(body, conversation.getId(), message.getId()),
                message.getCreatedAt()));
      }
    }
    return written;
  }

  /**
   * Erases everything they wrote; the places stay, under the name an erased account keeps. Their
   * reading marks go too, and their words in the reports that quote them beside someone else.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void forget(Long userId) {
    List<Conversation> conversations =
        em.createQuery(
                "select c from Conversation c where c.id in"
                    + " (select m.conversation.id from Message m where m.author.id = :userId)"
                    + " order by c.id",
                Conversation.class)
            .setParameter("userId", userId)
            .getResultList();
    Set<Long> teamIds = new HashSet<>();
    Timestamp now = Timestamp.from(Instant.now());
    for (Conversation conversation : conversations) {
      if (conversation.getTeam() != null) {
        teamIds.add(conversation.getTeam().getId());
      }
      conversationRepository.lock(conversation.getId());
      long rev = conversationRepository.advanceForChange(conversation.getId());
      em.createNativeStatement(
              "update messages set body = null, rev = :rev, deleted_at = coalesce(deleted_at, :now)"
                  + " where conversation_id = :id and author_id = :userId")
          .setParameter("rev", rev)
          .setParameter("now", now)
          .setParameter("id", conversation.getId())
          .setParameter("userId", userId)
          .execute();
      notifier.notify(
          new MessageSignal(conversation.getDomain().getId(), conversation.getId(), rev, null));
    }
    reports.forgetAuthor(userId, teamIds);
    em.createNativeStatement(
            "delete from conversation_pushes where user_id = :id or author_id = :id")
        .setParameter("id", userId)
        .execute();
    em.createNativeStatement("delete from conversation_members where user_id = :id")
        .setParameter("id", userId)
        .execute();
  }
}
