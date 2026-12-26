package fr.pedalons.service.messaging;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.enums.MessageKind;
import fr.pedalons.infrastructure.security.MessageCipher;
import fr.pedalons.repository.messaging.ConversationMemberRepository;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.messaging.ConversationRepository.Head;
import fr.pedalons.repository.messaging.ConversationRepository.Numbers;
import fr.pedalons.repository.messaging.MessageRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import io.hypersistence.tsid.TSID;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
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

  /** Longest text of a message, in characters. */
  public static final int MAX_LENGTH = 4000;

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
  @Inject MessageCipher cipher;

  /**
   * A message as its readers get it.
   *
   * @param text null when it was deleted or hidden by moderation
   * @param clientId for its author only, whose device matches it with what it sent
   */
  public record MessageView(
      Long id,
      long seq,
      long rev,
      MessageKind kind,
      @Nullable Long authorId,
      @Nullable UUID clientId,
      @Nullable String text,
      @Nullable Long replyToSeq,
      Instant createdAt,
      @Nullable Instant editedAt,
      boolean deleted,
      boolean hidden) {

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
   */
  @Logged
  @Transactional
  public MessageView send(
      Long conversationId, UUID clientId, String text, @Nullable Long replyToSeq) {
    WritableConversation conversation = access.requireWritable(conversationId);
    String content = checkText(text);
    User author = pedalonsContext.getUser();

    // Before looking for a first sending: a double tap waits here for the other to commit.
    boolean open = lock(conversation);
    Message sent =
        messageRepository.findSent(conversation.readable(), author.getId(), clientId).orElse(null);
    if (sent != null) {
      return view(sent, author);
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
    return view(message, author);
  }

  /** Corrects one's own message, within {@link #EDIT_WINDOW}. */
  @Logged
  @Transactional
  public MessageView edit(Long conversationId, Long messageId, String text) {
    WritableConversation conversation = access.requireWritable(conversationId);
    String content = checkText(text);
    if (!lock(conversation)) {
      throw new ForbiddenException();
    }
    Message message = ownMessage(conversation.readable(), messageId);
    Instant now = Instant.now();
    if (message.isDeleted()
        || message.getModerationHiddenAt() != null
        || message.getCreatedAt().plus(EDIT_WINDOW).isBefore(now)) {
      throw new ForbiddenException();
    }
    message.edit(
        cipher.encrypt(content, conversation.id(), messageId),
        conversationRepository.advanceForChange(conversation.readable()),
        now);
    return view(message, pedalonsContext.getUser());
  }

  /**
   * Deletes one's own message: its text is erased, its place stays. Twice is once. Whoever still
   * reads the conversation may, even closed or no longer open to their messages: taking back what
   * one wrote does not depend on the right to write more.
   */
  @Logged
  @Transactional
  public void delete(Long conversationId, Long messageId) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    conversationRepository.lock(conversation);
    Message message = ownMessage(conversation, messageId);
    if (!message.isDeleted()) {
      message.erase(conversationRepository.advanceForChange(conversation), Instant.now());
    }
  }

  /** Everything that changed after {@code sinceRev}: messages, corrections, deletions. */
  @Logged
  @Transactional
  public Changes changesSince(Long conversationId, long sinceRev) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    // The order matters: see ConversationRepository.head.
    Head head = conversationRepository.head(conversation);
    long firstSeq = firstSeq(head, conversation);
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
    return new Changes(reset, head.lastRev(), firstSeq, head.lastSeq(), views(messages));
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
        firstSeq(head, conversation),
        head.lastSeq(),
        views(messageRepository.findBefore(conversation, before, PAGE_SIZE)));
  }

  /** Marks everything up to {@code seq} as read by the caller. */
  @Logged
  @Transactional
  public void markRead(Long conversationId, long seq) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    memberRepository.advanceLastRead(conversation, pedalonsContext.getUserId(), Math.max(0, seq));
  }

  /** Holds the conversation until the commit; false when it was closed in the meantime. */
  private boolean lock(WritableConversation conversation) {
    return conversationRepository.lock(conversation.readable()) == ConversationState.OPEN;
  }

  private Message ownMessage(ReadableConversation conversation, Long messageId) {
    Message message =
        messageRepository
            .findById(conversation, messageId)
            .orElseThrow(ConversationNotFoundException::new);
    if (!isAuthor(message, pedalonsContext.getUser())) {
      throw new ForbiddenException();
    }
    return message;
  }

  private static long firstSeq(Head head, ReadableConversation conversation) {
    return Math.max(head.firstSeq(), conversation.firstVisibleSeq());
  }

  private static String checkText(String text) {
    String content = text.strip();
    if (content.isEmpty() || content.length() > MAX_LENGTH) {
      throw new BadRequestException();
    }
    return content;
  }

  private List<MessageView> views(List<Message> messages) {
    User caller = pedalonsContext.getUser();
    return messages.stream().map(message -> view(message, caller)).toList();
  }

  private MessageView view(Message message, User caller) {
    User author = message.getAuthor();
    byte[] body = message.getBody();
    boolean hidden = message.getModerationHiddenAt() != null;
    return new MessageView(
        message.getId(),
        message.getSeq(),
        message.getRev(),
        message.getKind(),
        author == null ? null : author.getId(),
        isAuthor(message, caller) ? message.getClientId() : null,
        body == null || hidden
            ? null
            : cipher.decrypt(body, message.getConversation().getId(), message.getId()),
        message.getReplyToSeq(),
        message.getCreatedAt(),
        message.getEditedAt(),
        message.isDeleted(),
        hidden);
  }

  private static boolean isAuthor(Message message, User user) {
    User author = message.getAuthor();
    return author != null && Objects.equals(author.getId(), user.getId());
  }
}
