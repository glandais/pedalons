package fr.pedalons.service.messaging;

import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.moderation.ContentReport;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.security.MessageCipher;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.messaging.MessageRepository;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.service.change.MessageSignal;
import fr.pedalons.service.change.PostgresNotifier;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

/**
 * The reports of a message (docs/LEDGER_*.md MSG-2, plan §11).
 *
 * <p>Who moderates reads what the report quotes, and nothing else: the message and the few before
 * it, copied when the reporter files it, which their screen says. Deciding never opens the
 * conversation, which a platform administrator may not read (D4).
 */
@ApplicationScoped
public class MessageReports {

  /** How many messages before the reported one go with it. */
  static final int CONTEXT = 5;

  private static final TypeReference<List<Quoted>> QUOTE = new TypeReference<>() {};

  @Inject ConversationAccess access;
  @Inject ConversationRepository conversationRepository;
  @Inject MessageRepository messageRepository;
  @Inject MessageService messageService;
  @Inject ContentReportRepository reportRepository;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject PostgresNotifier notifier;
  @Inject MessageCipher cipher;
  @Inject ObjectMapper objectMapper;

  /** One line of a quote, as the reporter saw it; {@code text} null for one they did not see. */
  public record Quoted(
      long authorId, String authorName, @Nullable String text, Instant sentAt, boolean reported) {}

  /** @param quote encrypted, for {@link #open} */
  public record Reported(User author, byte[] quote) {}

  /**
   * A message of this team that the caller reads, and what goes with its report. Empty when they do
   * not read it, or nothing of it is left to report.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public Optional<Reported> find(Team team, Long messageId) {
    Long conversationId =
        messageRepository.findConversationId(pedalonsContext.getDomainId(), messageId).orElse(null);
    if (conversationId == null) {
      return Optional.empty();
    }
    ReadableConversation conversation;
    try {
      conversation = access.requireReadable(conversationId);
    } catch (ConversationNotFoundException e) {
      return Optional.empty();
    }
    Team owner = conversation.conversation().getTeam();
    Message message = messageRepository.findById(conversation, messageId).orElse(null);
    if (owner == null || !owner.getId().equals(team.getId()) || message == null) {
      return Optional.empty();
    }
    User author = message.getAuthor();
    if (author == null || author.isDeleted() || message.isDeleted()) {
      return Optional.empty();
    }
    List<Message> messages =
        new ArrayList<>(
            messageRepository.findBefore(conversation, message.getSeq() + 1, CONTEXT + 1));
    Collections.reverse(messages);
    List<Quoted> quote = new ArrayList<>();
    for (MessageService.MessageView view : messageService.views(conversation, messages)) {
      User writer = view.author();
      if (writer != null) {
        boolean reported = view.id().equals(messageId);
        // Reported before, then dismissed: the view masks it, the report still needs it.
        String text = reported ? text(message) : view.text();
        quote.add(
            new Quoted(writer.getId(), writer.getDisplayName(), text, view.createdAt(), reported));
      }
    }
    return Optional.of(new Reported(author, seal(quote, team.getId(), messageId)));
  }

  private @Nullable String text(Message message) {
    byte[] body = message.getBody();
    return body == null
        ? null
        : cipher.decrypt(body, message.getConversation().getId(), message.getId());
  }

  /** What a report of a message quotes; empty for a comment that became one. */
  public List<Quoted> open(ContentReport report) {
    byte[] quote = report.getQuote();
    return quote == null
        ? List.of()
        : objectMapper.readValue(
            cipher.decrypt(quote, report.getTeam().getId(), report.getTargetId()), QUOTE);
  }

  private byte[] seal(List<Quoted> quote, Long teamId, Long messageId) {
    return cipher.encrypt(objectMapper.writeValueAsString(quote), teamId, messageId);
  }

  /**
   * Makes the reports of one message wait for each other, so that each counts those before it (as
   * {@code ContentReportRepository.lockReported} does for the rest).
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void lock(Long messageId) {
    messageRepository
        .findConversationId(pedalonsContext.getDomainId(), messageId)
        .ifPresent(conversationRepository::lock);
  }

  /** Hides it from everyone; already hidden, nothing changes. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void hide(Long messageId) {
    decide(
        messageId,
        message -> {
          if (message.getModerationHiddenAt() != null) {
            return false;
          }
          message.hide(Instant.now(), next(message));
          return true;
        });
  }

  /** Shows it again, if reports had hidden it. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void restore(Long messageId) {
    decide(
        messageId,
        message -> {
          if (message.getModerationHiddenAt() == null) {
            return false;
          }
          message.hide(null, next(message));
          return true;
        });
  }

  /** Deletes it, as its author would. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void remove(Long messageId) {
    decide(
        messageId,
        message -> {
          if (message.isDeleted()) {
            return false;
          }
          message.erase(next(message), Instant.now());
          messageRepository.eraseOriginalComment(messageId);
          return true;
        });
  }

  private interface Decision {
    /** Whether it changed the message. */
    boolean on(Message message);
  }

  private void decide(Long messageId, Decision decision) {
    lock(messageId);
    for (Message message :
        messageRepository.findReported(pedalonsContext.getDomainId(), List.of(messageId))) {
      if (decision.on(message)) {
        notifier.notify(
            new MessageSignal(
                pedalonsContext.getDomainId(),
                message.getConversation().getId(),
                message.getRev(),
                null));
      }
    }
  }

  private long next(Message message) {
    return conversationRepository.advanceForChange(message.getConversation().getId());
  }

  /** @param entity the ride it is about, null when it is about none */
  public record Place(fr.pedalons.domain.common.@Nullable TeamEntity entity, boolean hidden) {}

  /** Where each of these messages is, for a queue that never shows the conversation. */
  public Map<Long, Place> places(Collection<Long> messageIds) {
    Map<Long, Place> places = new HashMap<>();
    for (Message message :
        messageRepository.findReported(pedalonsContext.getDomainId(), messageIds)) {
      places.put(
          message.getId(),
          new Place(
              message.getConversation().getTeamEntity(), message.getModerationHiddenAt() != null));
    }
    return places;
  }

  /**
   * Takes an erased account out of the reports that quote it beside someone else's message. The
   * reports about that person are deleted whole.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void forgetAuthor(Long userId, Collection<Long> teamIds) {
    for (ContentReport report : reportRepository.findQuoting(teamIds)) {
      List<Quoted> quote = open(report);
      List<Quoted> kept = quote.stream().filter(line -> line.authorId() != userId).toList();
      if (kept.size() < quote.size()) {
        report.setQuote(seal(kept, report.getTeam().getId(), report.getTargetId()));
      }
    }
  }
}
