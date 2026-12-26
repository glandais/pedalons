package fr.pedalons.service.messaging;

import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.messaging.ConversationMember;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ConversationNotifyLevel;
import fr.pedalons.infrastructure.push.FcmClient;
import fr.pedalons.repository.messaging.ConversationMemberRepository;
import fr.pedalons.repository.messaging.ConversationPushRepository;
import fr.pedalons.repository.messaging.MessageRepository;
import fr.pedalons.repository.moderation.UserBlockRepository;
import fr.pedalons.repository.notification.NotificationTeamMuteRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * Who is pushed about a new message (docs/LEDGER_*.md MSG-2, plan §7). By default: everything in
 * the channel of a group one is registered to; only the answers to one's own messages in the
 * discussion of a ride one is registered to; nothing elsewhere. One's own choice for the
 * conversation comes before, a team whose notifications are off after.
 */
@ApplicationScoped
class MessagePushQueue {

  /** Time to open the conversation, or for the next messages to join the same push. */
  static final Duration DELAY = Duration.ofSeconds(10);

  @Inject ConversationAudience audience;
  @Inject ConversationMemberRepository memberRepository;
  @Inject ConversationPushRepository pushRepository;
  @Inject MessageRepository messageRepository;
  @Inject UserBlockRepository blockRepository;
  @Inject NotificationTeamMuteRepository teamMuteRepository;
  @Inject FcmClient fcm;

  void add(ReadableConversation readable, Message message, User author) {
    if (!fcm.isConfigured()) {
      return;
    }
    Conversation conversation = readable.conversation();
    TeamEntity entity = conversation.getTeamEntity();
    Team team = conversation.getTeam();
    if (entity == null || team == null) {
      return;
    }
    Set<Long> readers = audience.readersOf(conversation);
    Set<Long> involved = audience.ofRide(entity).involved(conversation.getRideGroupId());
    Long repliedTo = repliedTo(readable, message);
    Map<Long, ConversationMember> members = memberRepository.findByConversation(readable.id());
    Set<Long> recipients = new HashSet<>();
    for (Long userId : readers) {
      if (userId.equals(author.getId())) {
        continue;
      }
      ConversationNotifyLevel level =
          level(conversation, involved.contains(userId), members.get(userId), message);
      if (level == ConversationNotifyLevel.ALL
          || (level == ConversationNotifyLevel.MENTIONS && userId.equals(repliedTo))) {
        recipients.add(userId);
      }
    }
    if (recipients.isEmpty()) {
      return;
    }
    recipients.removeAll(
        teamMuteRepository.findMutedUserIds(team.getId(), List.copyOf(recipients)));
    recipients.removeAll(blockRepository.findBlockersOf(author.getId(), recipients));
    Instant due = message.getCreatedAt().plus(DELAY);
    // In the order of the ids: two conversations never wait for each other's rows.
    recipients.stream()
        .sorted()
        .forEach(userId ->
            pushRepository.queue(
                readable.id(),
                userId,
                author.getId(),
                message.getSeq(),
                userId.equals(repliedTo),
                due));
  }

  private @Nullable Long repliedTo(ReadableConversation conversation, Message message) {
    Long seq = message.getReplyToSeq();
    if (seq == null) {
      return null;
    }
    return messageRepository
        .findBySeq(conversation, seq)
        .map(Message::getAuthor)
        .map(User::getId)
        .orElse(null);
  }

  private static ConversationNotifyLevel level(
      Conversation conversation,
      boolean involved,
      @Nullable ConversationMember member,
      Message message) {
    if (member != null) {
      Instant mutedUntil = member.getMutedUntil();
      if (mutedUntil != null && mutedUntil.isAfter(message.getCreatedAt())) {
        return ConversationNotifyLevel.NONE;
      }
    }
    return level(conversation, involved, member);
  }

  /** What this person gets pushed, their own choice or the default, a pause aside. */
  static ConversationNotifyLevel level(
      Conversation conversation, boolean involved, @Nullable ConversationMember member) {
    ConversationNotifyLevel chosen = member == null ? null : member.getNotifyLevel();
    if (chosen != null) {
      return chosen;
    }
    if (!involved) {
      return ConversationNotifyLevel.NONE;
    }
    return Objects.nonNull(conversation.getRideGroupId())
        ? ConversationNotifyLevel.ALL
        : ConversationNotifyLevel.MENTIONS;
  }
}
