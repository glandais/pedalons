package fr.pedalons.service.messaging;

import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.infrastructure.security.MessageCipher;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.messaging.ConversationRepository.Numbers;
import fr.pedalons.repository.moderation.ContentReportRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.hibernate.Hibernate;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Turns messaging on for a team, and back off (docs/LEDGER_*.md MSG-2, plan §12).
 *
 * <p>On, the comments of its rides become the messages of their discussions, with their author,
 * their date and their id; nobody is told, nothing is unread. The comments stay as they were, for
 * the way back. Off, what was written since in the discussions becomes comments, and what was
 * deleted there is deleted: nothing is lost but the channels of the groups, which no comment can
 * hold — a whole team would read them. They wait, closed, for messaging to come back on.
 *
 * <p>Everything in the caller's transaction, under the team's lock: {@code CommentService} takes
 * the same one to write.
 */
@ApplicationScoped
public class MessagingActivation {

  private static final Logger LOG = Logger.getLogger(MessagingActivation.class);

  @Inject EntityManager em;
  @Inject MessageCipher cipher;
  @Inject ConversationRepository conversationRepository;
  @Inject ContentReportRepository reportRepository;

  /**
   * Nothing happens when it already is as asked.
   *
   * @throws ConflictException {@code MESSAGING_NOT_CONFIGURED} without a key to encrypt with
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void set(Team team, boolean on) {
    em.refresh(team, LockModeType.PESSIMISTIC_WRITE);
    if (team.isMessagingEnabled() == on) {
      return;
    }
    if (on) {
      if (!cipher.isConfigured()) {
        throw new ConflictException(ErrorCode.MESSAGING_NOT_CONFIGURED);
      }
      int taken = takeComments(team);
      team.setMessagingEnabledAt(Instant.now());
      LOG.infof("Messaging on for team %d: %d comment(s) taken over", team.getId(), taken);
    } else {
      int given = giveComments(team);
      team.setMessagingEnabledAt(null);
      LOG.infof("Messaging off for team %d: %d message(s) given back", team.getId(), given);
    }
    em.flush();
  }

  private int takeComments(Team team) {
    List<Comment> comments =
        em.createQuery(
                "select c from Comment c join fetch c.createdBy where c.teamEntity.id in"
                    + " (select r.id from Ride r where r.team.id = :teamId)"
                    + " order by c.teamEntity.id, c.createdAt, c.id",
                Comment.class)
            .setParameter("teamId", team.getId())
            .getResultList();
    Map<Long, List<Comment>> byRide = new HashMap<>();
    for (Comment comment : comments) {
      byRide.computeIfAbsent(comment.getTeamEntity().getId(), id -> new ArrayList<>()).add(comment);
    }
    // A second time on: what was a message the first time already is one.
    int taken = 0;
    for (Map.Entry<Long, List<Comment>> ride : byRide.entrySet()) {
      taken += takeComments(em.find(Ride.class, ride.getKey()), ride.getValue());
    }
    forgetDeletedComments(team);
    reportRepository.retarget(
        comments.stream().map(Comment::getId).toList(),
        ReportTargetType.COMMENT,
        ReportTargetType.MESSAGE);
    return taken;
  }

  private int takeComments(Ride ride, List<Comment> comments) {
    Conversation conversation =
        conversationRepository.getOrCreate(
            Conversation.ofContext(ride, null, ConversationReadPolicy.TEAM));
    Long conversationId = conversation.getId();
    conversationRepository.lock(conversationId);
    Map<Long, Long> seqById = new HashMap<>();
    messagesOf(conversationId).forEach(m -> seqById.put(m.getId(), m.getSeq()));
    int taken = 0;
    for (Comment comment : comments) {
      Long id = comment.getId();
      if (seqById.containsKey(id)) {
        continue;
      }
      Numbers numbers =
          conversationRepository.advanceForMessage(conversationId, comment.getCreatedAt());
      Comment parent = comment.getParent();
      User author = comment.getCreatedBy();
      Message message =
          new Message(
              id,
              conversation,
              numbers.seq(),
              numbers.rev(),
              author,
              UUID.nameUUIDFromBytes(("comment:" + id).getBytes(StandardCharsets.UTF_8)),
              cipher.encrypt(comment.getContent(), conversationId, id),
              parent == null ? null : seqById.get(parent.getId()),
              comment.getCreatedAt());
      if (author.isDeleted() || comment.getContent().isEmpty()) {
        message.erase(numbers.rev(), comment.getUpdatedAt());
      }
      if (comment.getModerationHiddenAt() != null) {
        message.hide(comment.getModerationHiddenAt(), numbers.rev());
      }
      em.persist(message);
      seqById.put(id, numbers.seq());
      taken++;
    }
    em.flush();
    conversationRepository.markImported(conversationId);
    return taken;
  }

  /** On again: a message whose comment was deleted while messaging was off is deleted too. */
  private void forgetDeletedComments(Team team) {
    for (Conversation conversation : discussionsOf(team)) {
      for (Message message : messagesOf(conversation.getId())) {
        if (message.getAuthor() != null
            && !message.isDeleted()
            && em.find(Comment.class, message.getId()) == null) {
          message.erase(
              conversationRepository.advanceForChange(conversation.getId()), Instant.now());
        }
      }
    }
  }

  private int giveComments(Team team) {
    int given = 0;
    List<Long> ids = new ArrayList<>();
    for (Conversation conversation : discussionsOf(team)) {
      conversationRepository.lock(conversation.getId());
      Map<Long, Message> bySeq = new HashMap<>();
      List<Message> messages = messagesOf(conversation.getId());
      messages.forEach(message -> bySeq.put(message.getSeq(), message));
      List<Long> deleted = new ArrayList<>();
      for (Message message : messages) {
        User author = message.getAuthor();
        if (author == null) {
          continue;
        }
        ids.add(message.getId());
        if (message.isDeleted()) {
          deleted.add(message.getId());
          continue;
        }
        byte[] body = Objects.requireNonNull(message.getBody());
        Message root = rootOf(message, bySeq);
        given +=
            upsertComment(
                conversation,
                message,
                author,
                cipher.decrypt(body, conversation.getId(), message.getId()),
                root == null ? null : root.getId());
      }
      // Last: what answered them hangs from someone else by now.
      deleted.forEach(this::deleteComment);
    }
    reportRepository.retarget(ids, ReportTargetType.MESSAGE, ReportTargetType.COMMENT);
    return given;
  }

  /**
   * The first message of the thread this one answers that is not deleted — null when none is left:
   * a comment has one level of answers, and none under a comment that is gone.
   */
  private static @Nullable Message rootOf(Message message, Map<Long, Message> bySeq) {
    Message root = null;
    Long seq = message.getReplyToSeq();
    while (seq != null) {
      Message parent = bySeq.get(seq);
      if (parent == null) {
        break;
      }
      if (!parent.isDeleted()) {
        root = parent;
      }
      seq = parent.getReplyToSeq();
    }
    return root;
  }

  private int upsertComment(
      Conversation conversation,
      Message message,
      User author,
      String text,
      @Nullable Long parentId) {
    Instant changed =
        message.getEditedAt() == null ? message.getCreatedAt() : message.getEditedAt();
    return em.createNativeStatement(
            """
            insert into comments
              (id, team_entity_id, parent_id, content, created_by_id, created_at, updated_at,
               version, moderation_hidden_at)
            values
              (:id, :entityId, cast(:parentId as bigint), :text, :authorId, :createdAt, :changed,
               0, cast(:hiddenAt as timestamptz))
            on conflict (id) do update
              set content = excluded.content, parent_id = excluded.parent_id,
                  updated_at = excluded.updated_at,
                  moderation_hidden_at = excluded.moderation_hidden_at
            """)
        .setParameter("id", message.getId())
        .setParameter("entityId", Objects.requireNonNull(conversation.getTeamEntity()).getId())
        .setParameter("parentId", parentId, Long.class)
        .setParameter("text", text)
        .setParameter("authorId", author.getId())
        .setParameter("createdAt", Timestamp.from(message.getCreatedAt()))
        .setParameter("changed", Timestamp.from(changed))
        .setParameter(
            "hiddenAt",
            message.getModerationHiddenAt() == null
                ? null
                : Timestamp.from(message.getModerationHiddenAt()),
            Timestamp.class)
        .execute();
  }

  private void deleteComment(Long id) {
    em.createNativeStatement("delete from comments where parent_id = :id")
        .setParameter("id", id)
        .execute();
    em.createNativeStatement("delete from comments where id = :id")
        .setParameter("id", id)
        .execute();
  }

  private List<Conversation> discussionsOf(Team team) {
    return em
        .createQuery(
            "select c from Conversation c join fetch c.teamEntity where c.team.id = :teamId"
                + " and c.readPolicy = :policy and c.rideGroupId is null",
            Conversation.class)
        .setParameter("teamId", team.getId())
        .setParameter("policy", ConversationReadPolicy.TEAM)
        .getResultList()
        .stream()
        .filter(c -> Hibernate.unproxy(c.getTeamEntity()) instanceof Ride)
        .toList();
  }

  private List<Message> messagesOf(Long conversationId) {
    return em.createQuery(
            "select m from Message m left join fetch m.author where m.conversation.id = :id"
                + " order by m.seq",
            Message.class)
        .setParameter("id", conversationId)
        .getResultList();
  }
}
