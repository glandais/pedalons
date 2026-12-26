package fr.pedalons.service.messaging;

import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.messaging.ConversationMember;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ConversationMembership;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.infrastructure.security.MessageCipher;
import io.hypersistence.tsid.TSID;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.UUID;

/** Conversations and messages put there without asking who may: what the tests start from. */
@ApplicationScoped
class MessagingTestData {

  @Inject EntityManager em;
  @Inject MessageCipher cipher;

  @Transactional
  Conversation save(Conversation conversation) {
    em.persist(conversation);
    return conversation;
  }

  @Transactional
  void suspend(Domain domain, boolean suspended) {
    em.find(Domain.class, domain.getId()).setMessagingSuspended(suspended);
  }

  @Transactional
  void disable(Team team) {
    em.find(Team.class, team.getId()).setMessagingEnabledAt(null);
  }

  /** A single value, straight from the database. */
  @Transactional
  <T> T value(String sql, Class<T> type, Object... parameters) {
    var query = em.createNativeQuery(sql, type);
    for (int i = 0; i < parameters.length; i++) {
      query.setParameter(i + 1, parameters[i]);
    }
    return query.getSingleResultOrNull();
  }

  @Transactional
  void join(Conversation conversation, User user, ConversationMembership membership, long from) {
    em.persist(
        new ConversationMember(
            em.getReference(Conversation.class, conversation.getId()),
            em.getReference(User.class, user.getId()),
            membership,
            from));
  }

  @Transactional
  void setState(Conversation conversation, ConversationState state) {
    em.find(Conversation.class, conversation.getId()).changeState(state);
  }

  /** A message of this person, whatever they may do. */
  @Transactional
  Long write(Conversation conversation, User author, String text) {
    Object[] numbers =
        em.createNativeQuery(
                "update conversations set last_seq = last_seq + 1, last_rev = last_rev + 1"
                    + " where id = :id returning last_seq, last_rev",
                Object[].class)
            .setParameter("id", conversation.getId())
            .getSingleResult();
    Long id = TSID.Factory.getTsid().toLong();
    em.persist(
        new Message(
            id,
            em.getReference(Conversation.class, conversation.getId()),
            ((Number) numbers[0]).longValue(),
            ((Number) numbers[1]).longValue(),
            em.getReference(User.class, author.getId()),
            UUID.randomUUID(),
            cipher.encrypt(text, conversation.getId(), id),
            null,
            Instant.now()));
    return id;
  }

  /** So that a test writing a lot does not meet the limit per minute. */
  @Transactional
  void forgetMessages() {
    em.createNativeStatement("delete from messages").execute();
  }

  @Transactional
  void age(Long messageId, Instant createdAt) {
    em.createNativeStatement("update messages set created_at = :at where id = :id")
        .setParameter("at", java.sql.Timestamp.from(createdAt))
        .setParameter("id", messageId)
        .execute();
  }

  @Transactional
  void hide(Long messageId) {
    em.createNativeStatement("update messages set moderation_hidden_at = now() where id = :id")
        .setParameter("id", messageId)
        .execute();
  }

  /** What the database holds of the text. */
  @Transactional
  byte[] storedBody(Long messageId) {
    return em.createNativeQuery("select body from messages where id = :id", byte[].class)
        .setParameter("id", messageId)
        .getSingleResultOrNull();
  }

  @Transactional
  void setStoredBody(Long messageId, byte[] body) {
    em.createNativeStatement("update messages set body = :body where id = :id")
        .setParameter("body", body)
        .setParameter("id", messageId)
        .execute();
  }

  @Transactional
  long lastRead(Conversation conversation, User user) {
    return em.createQuery(
            "select m.lastReadSeq from ConversationMember m"
                + " where m.conversation.id = :id and m.user.id = :userId",
            Long.class)
        .setParameter("id", conversation.getId())
        .setParameter("userId", user.getId())
        .getSingleResult();
  }

  @Transactional
  long countMessages(Conversation conversation) {
    return em.createQuery(
            "select count(m) from Message m where m.conversation.id = :id", Long.class)
        .setParameter("id", conversation.getId())
        .getSingleResult();
  }
}
