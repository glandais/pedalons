package fr.pedalons.service.messaging;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.infrastructure.security.MessageCipher;
import fr.pedalons.repository.messaging.ConversationMemberRepository;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.messaging.ConversationRepository.Head;
import fr.pedalons.repository.messaging.ConversationRepository.Numbers;
import fr.pedalons.repository.messaging.MessageRepository;
import fr.pedalons.service.change.MessageSignal;
import fr.pedalons.service.change.PostgresNotifier;
import io.hypersistence.tsid.TSID;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * The writes of a message and what each entails: its number, the signal to the readers, the pushes.
 * Shared by {@link MessageService} and by the comments of a ride ({@link RideCommentMessages}); it
 * decides about no right, hence the {@link WritableConversation} (docs/LEDGER_*.md MSG-2).
 */
@ApplicationScoped
class MessageWriter {

  @Inject ConversationRepository conversationRepository;
  @Inject ConversationMemberRepository memberRepository;
  @Inject MessageRepository messageRepository;
  @Inject MessagePushQueue pushQueue;
  @Inject MessageCipher cipher;
  @Inject PostgresNotifier notifier;

  @ConfigProperty(name = "pedalons.messages.max-per-minute")
  int maxPerMinute;

  /** Under the same {@code clientId}, returns the first one and writes nothing. */
  @Transactional(Transactional.TxType.MANDATORY)
  Message send(
      WritableConversation conversation,
      User author,
      UUID clientId,
      String text,
      @Nullable Long replyToSeq) {
    String content = checkText(text);
    // Before looking for a first sending: a double tap waits here for the other to commit.
    boolean open = lock(conversation);
    Message sent =
        messageRepository.findSent(conversation.readable(), author.getId(), clientId).orElse(null);
    if (sent != null) {
      return sent;
    }
    if (!open) {
      throw new ForbiddenException();
    }
    if (replyToSeq != null) {
      Head head = conversationRepository.head(conversation.readable());
      if (replyToSeq < firstSeq(head, conversation.readable()) || replyToSeq > head.lastSeq()) {
        throw new BadRequestException();
      }
    }
    Instant now = Instant.now();
    if (messageRepository.countSentSince(author.getId(), now.minus(Duration.ofMinutes(1)))
        >= maxPerMinute) {
      throw new TooManyRequestsException(ErrorCode.MESSAGE_RATE_LIMITED, 60);
    }

    Numbers numbers = conversationRepository.advanceForMessage(conversation, now);
    Long id = TSID.Factory.getTsid().toLong();
    Message message =
        new Message(
            id,
            conversation.readable().conversation(),
            numbers.seq(),
            numbers.rev(),
            author,
            clientId,
            cipher.encrypt(content, conversation.id(), id),
            replyToSeq,
            now);
    messageRepository.insert(message);
    // One's own message is never unread.
    memberRepository.advanceLastRead(conversation.readable(), author.getId(), numbers.seq());
    pushQueue.add(conversation.readable(), message, author);
    signal(conversation.readable(), numbers.rev());
    return message;
  }

  /** Erases the text for good and leaves its place. Twice is once. The caller holds the lock. */
  @Transactional(Transactional.TxType.MANDATORY)
  void erase(ReadableConversation conversation, Message message) {
    if (!message.isDeleted()) {
      long rev = conversationRepository.advanceForChange(conversation);
      message.erase(rev, Instant.now());
      messageRepository.eraseOriginalComment(message.getId());
      signal(conversation, rev);
    }
  }

  /** Holds the conversation until the commit; false when it was closed in the meantime. */
  boolean lock(WritableConversation conversation) {
    return conversationRepository.lock(conversation.readable()) == ConversationState.OPEN;
  }

  void signal(ReadableConversation conversation, long rev) {
    notifier.notify(
        new MessageSignal(
            conversation.conversation().getDomain().getId(), conversation.id(), rev, null));
  }

  static long firstSeq(Head head, ReadableConversation conversation) {
    return Math.max(head.firstSeq(), conversation.firstVisibleSeq());
  }

  static String checkText(String text) {
    String content = text.strip();
    if (content.isEmpty() || content.length() > MessageService.MAX_LENGTH) {
      throw new BadRequestException();
    }
    return content;
  }
}
