package fr.pedalons.service.messaging;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.messaging.ConversationMember;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.push.FcmClient;
import fr.pedalons.infrastructure.push.FcmException;
import fr.pedalons.repository.messaging.ConversationMemberRepository;
import fr.pedalons.repository.messaging.ConversationPushRepository;
import fr.pedalons.repository.messaging.ConversationPushRepository.Due;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.service.notification.DevicePush;
import fr.pedalons.service.notification.NotificationTexts;
import fr.pedalons.service.notification.NotificationTexts.MessagePush;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Sends the pushes about messages (docs/LEDGER_*.md MSG-2): who wrote and where, never what (D3).
 *
 * <p>Checked again when it leaves: read in the meantime, no longer a reader, or the message erased,
 * and nothing goes. Best effort, one attempt: the badge and the conversation say the same.
 */
@ApplicationScoped
public class MessagePushSender {

  private static final Logger LOG = Logger.getLogger(MessagePushSender.class);

  static final int BATCH = 200;

  /** A push held for a phone switched off is dropped after this long. */
  private static final Duration LIFETIME = Duration.ofDays(1);

  @Inject FcmClient fcm;
  @Inject DevicePush devicePush;
  @Inject ConversationPushRepository pushRepository;
  @Inject ConversationRepository conversationRepository;
  @Inject ConversationMemberRepository memberRepository;
  @Inject ConversationAudience audience;
  @Inject NotificationTexts texts;
  @Inject EntityManager em;

  /** What to send, worded, once nothing more is needed from the database. */
  record Ready(Long userId, String title, String body, Map<String, String> data) {}

  @Scheduled(
      every = "5s",
      delayed = "10s",
      identity = "message-pushes",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    if (fcm.isConfigured()) {
      sendDue(Instant.now());
    }
  }

  /** @return how many pushes were sent */
  public int sendDue(Instant now) {
    List<Due> due = QuarkusTransaction.requiringNew().call(() -> pushRepository.take(now, BATCH));
    int sent = 0;
    for (Due push : due) {
      try {
        Ready ready = QuarkusTransaction.requiringNew().call(() -> prepare(push));
        if (ready != null) {
          devicePush.send(
              ready.userId(), ready.title(), ready.body(), ready.data(), now.plus(LIFETIME));
          sent++;
        }
      } catch (FcmException | RuntimeException e) {
        LOG.warnf(
            "Message push dropped for user %d, conversation %d: %s",
            push.userId(), push.conversationId(), e.getMessage());
      }
    }
    return sent;
  }

  @Nullable Ready prepare(Due push) {
    Conversation conversation = conversationRepository.findById(push.conversationId());
    User user = em.find(User.class, push.userId());
    User author = em.find(User.class, push.authorId());
    if (conversation == null
        || user == null
        || author == null
        || author.isDeleted()
        || !audience.readersOf(conversation).contains(push.userId())) {
      return null;
    }
    TeamEntity ride = conversation.getTeamEntity();
    Team team = conversation.getTeam();
    if (ride == null || team == null) {
      return null;
    }
    ConversationMember member =
        memberRepository
            .findByConversationAndUser(push.conversationId(), push.userId())
            .orElse(null);
    long from = Math.max(push.fromSeq(), member == null ? 0 : member.getLastReadSeq() + 1);
    // Counted now: a message erased since, or hidden by reports, is not one to come and read.
    long waiting = countShown(push.conversationId(), push.userId(), from, push.toSeq());
    if (waiting == 0) {
      return null;
    }
    Long groupId = conversation.getRideGroupId();
    RideGroup group = groupId == null ? null : em.find(RideGroup.class, groupId);
    MessagePush worded =
        texts.messagePush(
            user.getLanguage(),
            ride.getName(),
            group == null ? null : group.getName(),
            author.getDisplayName(),
            waiting,
            push.reply());

    Map<String, String> data = new LinkedHashMap<>();
    data.put("type", "MESSAGE");
    data.put("conversationId", TsidUtils.toString(push.conversationId()));
    data.put("teamSlug", team.getSlug());
    // Replaces the previous one about the same conversation instead of piling up.
    data.put("tag", "conversation-" + TsidUtils.toString(push.conversationId()));
    String path = "/teams/" + team.getSlug() + "/rides/" + ride.getSlug();
    data.put("path", group == null ? path : path + "/groups/" + TsidUtils.toString(group.getId()));
    return new Ready(push.userId(), worded.title(), worded.body(), data);
  }

  private long countShown(long conversationId, long userId, long from, long to) {
    return em.createQuery(
            "select count(m) from Message m where m.conversation.id = :id"
                + " and m.seq between :from and :to and m.deletedAt is null"
                + " and m.moderationHiddenAt is null and m.author.id <> :userId",
            Long.class)
        .setParameter("id", conversationId)
        .setParameter("from", from)
        .setParameter("to", to)
        .setParameter("userId", userId)
        .getSingleResult();
  }
}
