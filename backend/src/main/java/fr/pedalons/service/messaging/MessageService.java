package fr.pedalons.service.messaging;

import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.MessageKind;
import fr.pedalons.enums.MessageMask;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.infrastructure.security.MessageCipher;
import fr.pedalons.repository.messaging.ConversationMemberRepository;
import fr.pedalons.repository.messaging.ConversationPushRepository;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.messaging.ConversationRepository.Head;
import fr.pedalons.repository.messaging.MessageRepository;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.repository.moderation.UserBlockRepository;
import fr.pedalons.service.change.MessageSignal;
import fr.pedalons.service.change.PostgresNotifier;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Writes and reads messages (docs/LEDGER_*.md MSG-1). Every method starts with {@link
 * ConversationAccess}; {@code MessagingAccessMatrixTest} calls each of them as every kind of
 * caller, and fails on one it does not know.
 *
 * <p>How a client keeps up: it holds the {@code rev} of its last answer and asks {@link
 * #changesSince} for the rest, whether it was told of a change, came back from a cut or starts
 * cold. Applying an answer twice changes nothing.
 */
@ApplicationScoped
public class MessageService {

  /** Longest text of a message, in characters: that of a comment, which becomes one. */
  public static final int MAX_LENGTH = 5000;

  /** How long its author may correct a message. Deleting it has no limit. */
  public static final Duration EDIT_WINDOW = Duration.ofMinutes(15);

  /** Beyond this many changes a client starts again from the last page. */
  public static final int MAX_CHANGES = 200;

  static final int PAGE_SIZE = 50;

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject ConversationAccess access;
  @Inject ConversationRepository conversationRepository;
  @Inject ConversationMemberRepository memberRepository;
  @Inject MessageRepository messageRepository;
  @Inject UserBlockRepository blockRepository;
  @Inject ContentReportRepository reportRepository;
  @Inject MessageWriter writer;
  @Inject ConversationPushRepository pushRepository;
  @Inject PostgresNotifier notifier;
  @Inject MessageCipher cipher;

  /**
   * A message as its readers get it.
   *
   * @param text null when {@code mask} says why it is not shown
   * @param clientId for its author only, whose device matches it with what it sent
   */
  public record MessageView(
      Long id,
      long seq,
      long rev,
      MessageKind kind,
      @Nullable User author,
      @Nullable UUID clientId,
      @Nullable String text,
      @Nullable Long replyToSeq,
      Instant createdAt,
      @Nullable Instant editedAt,
      @Nullable MessageMask mask) {

    /** Without the text: a view that ends up in a log must not carry a message there. */
    @Override
    public String toString() {
      return "MessageView[id=" + id + ", seq=" + seq + ", rev=" + rev + "]";
    }
  }

  /**
   * @param reset the client is too far behind, or ahead: it drops what it holds and reads the last
   *     page again; {@code messages} is empty
   * @param rev what to ask from next time
   * @param firstSeq anything before it is no longer kept, or not for this reader
   */
  public record Changes(
      boolean reset, long rev, long firstSeq, long lastSeq, List<MessageView> messages) {}

  /** Messages, the most recent first, and where to ask for changes from. */
  public record Page(long rev, long firstSeq, long lastSeq, List<MessageView> messages) {}

  /**
   * Sends a message. Sent again under the same {@code clientId} — an answer lost on the way — it
   * returns the first one and writes nothing.
   *
   * @throws TooManyRequestsException beyond the messages one person sends in a minute
   */
  @Logged
  @Transactional
  public MessageView send(
      Long conversationId, UUID clientId, String text, @Nullable Long replyToSeq) {
    WritableConversation conversation = access.requireWritable(conversationId);
    User author = pedalonsContext.getUser();
    return views(
            conversation.readable(),
            List.of(writer.send(conversation, author, clientId, text, replyToSeq)))
        .getFirst();
  }

  /** Corrects one's own message, within {@link #EDIT_WINDOW}. */
  @Logged
  @Transactional
  public MessageView edit(Long conversationId, Long messageId, String text) {
    WritableConversation conversation = access.requireWritable(conversationId);
    String content = MessageWriter.checkText(text);
    if (!writer.lock(conversation)) {
      throw new ForbiddenException();
    }
    Message message = ownMessage(conversation.readable(), messageId);
    Instant now = Instant.now();
    if (message.isDeleted()
        || message.getModerationHiddenAt() != null
        || message.getCreatedAt().plus(EDIT_WINDOW).isBefore(now)) {
      throw new ForbiddenException();
    }
    long rev = conversationRepository.advanceForChange(conversation.readable());
    message.edit(cipher.encrypt(content, conversation.id(), messageId), rev, now);
    writer.signal(conversation.readable(), rev);
    return views(conversation.readable(), List.of(message)).getFirst();
  }

  /**
   * Deletes one's own message, or anyone's when organizing the team: its text is erased, its place stays. Twice is once. Whoever still
   * reads the conversation may, even closed or no longer open to their messages: taking back what
   * one wrote does not depend on the right to write more.
   */
  @Logged
  @Transactional
  public void delete(Long conversationId, Long messageId) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    conversationRepository.lock(conversation);
    Message message = message(conversation, messageId);
    if (!isAuthor(message, pedalonsContext.getUserId()) && !conversation.isOrganizer()) {
      throw new ForbiddenException();
    }
    writer.erase(conversation, message);
  }

  /** Everything that changed after {@code sinceRev}: messages, corrections, deletions. */
  @Logged
  @Transactional
  public Changes changesSince(Long conversationId, long sinceRev) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    // The order matters: see ConversationRepository.head.
    Head head = conversationRepository.head(conversation);
    long firstSeq = MessageWriter.firstSeq(head, conversation);
    // Ahead of us: a database restored from a backup, whose numbers will be given again.
    boolean reset = sinceRev > head.lastRev() || sinceRev < 0;
    List<Message> messages =
        reset
            ? List.of()
            : messageRepository.findChangedSince(conversation, sinceRev, MAX_CHANGES + 1);
    if (messages.size() > MAX_CHANGES) {
      reset = true;
      messages = List.of();
    }
    return new Changes(
        reset, head.lastRev(), firstSeq, head.lastSeq(), views(conversation, messages));
  }

  /** The messages before {@code beforeSeq}, or the last ones. */
  @Logged
  @Transactional
  public Page page(Long conversationId, @Nullable Long beforeSeq) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    Head head = conversationRepository.head(conversation);
    long before = beforeSeq == null ? Long.MAX_VALUE : beforeSeq;
    return new Page(
        head.lastRev(),
        MessageWriter.firstSeq(head, conversation),
        head.lastSeq(),
        views(conversation, messageRepository.findBefore(conversation, before, PAGE_SIZE)));
  }

  /** Marks everything up to {@code seq} as read by the caller. */
  @Logged
  @Transactional
  public void markRead(Long conversationId, long seq) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    Long userId = pedalonsContext.getUserId();
    memberRepository.advanceLastRead(conversation, userId, Math.max(0, seq));
    pushRepository.cancelRead(conversation.id(), userId, seq);
    // Their other devices put the badge out; nobody else is told who read what.
    notifier.notify(
        new MessageSignal(
            pedalonsContext.getDomainId(), conversation.id(), /* rev= */ null, userId));
  }

  private Message ownMessage(ReadableConversation conversation, Long messageId) {
    Message message = message(conversation, messageId);
    if (!isAuthor(message, pedalonsContext.getUserId())) {
      throw new ForbiddenException();
    }
    return message;
  }

  private Message message(ReadableConversation conversation, Long messageId) {
    return messageRepository
        .findById(conversation, messageId)
        .orElseThrow(ConversationNotFoundException::new);
  }

  /**
   * As this reader gets them: without the text of what was deleted, hidden by reports, reported by
   * them, or written by someone they blocked. Two queries, whatever the number of messages.
   */
  List<MessageView> views(ReadableConversation conversation, Collection<Message> messages) {
    if (messages.isEmpty()) {
      return List.of();
    }
    Long callerId = pedalonsContext.getUserId();
    Set<Long> blocked = blockRepository.findBlockedIds(callerId);
    Set<Long> reported =
        reportRepository.findReportedTargetIds(
            callerId, ReportTargetType.MESSAGE, messages.stream().map(Message::getId).toList());
    return messages.stream()
        .map(message -> view(conversation, message, callerId, blocked, reported))
        .toList();
  }

  /** One message of each of these conversations, by conversation, for a list. */
  Map<Long, MessageView> viewsOf(
      Map<Long, ReadableConversation> conversations, Map<Long, Message> messages) {
    Map<Long, MessageView> views = new HashMap<>();
    if (messages.isEmpty()) {
      return views;
    }
    Long callerId = pedalonsContext.getUserId();
    Set<Long> blocked = blockRepository.findBlockedIds(callerId);
    Set<Long> reported =
        reportRepository.findReportedTargetIds(
            callerId,
            ReportTargetType.MESSAGE,
            messages.values().stream().map(Message::getId).toList());
    messages.forEach((conversationId, message) -> {
      ReadableConversation conversation = conversations.get(conversationId);
      if (conversation != null) {
        views.put(conversationId, view(conversation, message, callerId, blocked, reported));
      }
    });
    return views;
  }

  private MessageView view(
      ReadableConversation conversation,
      Message message,
      Long callerId,
      Set<Long> blocked,
      Set<Long> reported) {
    User author = message.getAuthor();
    boolean own = isAuthor(message, callerId);
    byte[] body = message.getBody();
    MessageMask mask =
        message.isDeleted()
            ? MessageMask.DELETED
            : message.getModerationHiddenAt() != null
                ? MessageMask.HIDDEN
                : reported.contains(message.getId())
                    ? MessageMask.REPORTED
                    : author != null && blocked.contains(author.getId())
                        ? MessageMask.BLOCKED
                        : null;
    return new MessageView(
        message.getId(),
        message.getSeq(),
        message.getRev(),
        message.getKind(),
        author,
        own ? message.getClientId() : null,
        body == null || mask != null
            ? null
            : cipher.decrypt(body, conversation.id(), message.getId()),
        message.getReplyToSeq(),
        message.getCreatedAt(),
        message.getEditedAt(),
        mask);
  }

  private static boolean isAuthor(Message message, Long userId) {
    User author = message.getAuthor();
    return author != null && author.getId().equals(userId);
  }
}
