package fr.pedalons.service.messaging;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.comments.request.CommentListQuery;
import fr.pedalons.dto.comments.request.CommentRequest;
import fr.pedalons.dto.comments.response.CommentDto;
import fr.pedalons.dto.comments.response.CommentListResponse;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.MessageKind;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.SortDirection;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.messaging.MessageRepository;
import fr.pedalons.service.messaging.MessageService.MessageView;
import fr.pedalons.service.security.CallerSession;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The discussion of a ride, as the comments the installed apps and the MCP server still ask for
 * (docs/LEDGER_*.md MSG-2, plan §12). Never the channel of a group: these endpoints promise the
 * whole team.
 *
 * <p>A message and the comment it is shown as have one id, which is also that of the comment it was
 * taken over from: an app answers, reports or deletes what it loaded before the change. A thread of
 * answers, as deep as it goes, hangs flat from its first message.
 */
@ApplicationScoped
public class RideCommentMessages {

  /** The oldest messages beyond it are not shown as comments. */
  static final int MAX = 2000;

  @Inject ConversationAccess access;
  @Inject MessageRepository messageRepository;
  @Inject MessageService messageService;
  @Inject MessageWriter writer;
  @Inject ConversationRepository conversationRepository;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject CallerSession callerSession;

  @Transactional(Transactional.TxType.MANDATORY)
  public CommentListResponse list(Ride ride, CommentListQuery query) {
    ReadableConversation conversation = access.findRideDiscussion(ride).orElse(null);
    List<MessageView> messages = new ArrayList<>();
    if (conversation != null) {
      messages.addAll(
          messageService.views(
              conversation, messageRepository.findBefore(conversation, Long.MAX_VALUE, MAX)));
      Collections.reverse(messages);
      messages.removeIf(message -> message.kind() != MessageKind.TEXT || message.author() == null);
    }
    Map<Long, MessageView> bySeq = new HashMap<>();
    messages.forEach(message -> bySeq.put(message.seq(), message));

    List<MessageView> roots = new ArrayList<>();
    Map<Long, List<MessageView>> answers = new HashMap<>();
    int total = 0;
    for (MessageView message : messages) {
      boolean shown = message.mask() == null;
      if (shown) {
        total++;
      }
      MessageView root = rootOf(message, bySeq);
      if (root == message) {
        roots.add(message);
      } else if (shown) {
        answers.computeIfAbsent(root.id(), id -> new ArrayList<>()).add(message);
      }
    }
    // What is masked stays only to carry the answers to it.
    roots.removeIf(root -> root.mask() != null && !answers.containsKey(root.id()));
    if (query.sort() == SortDirection.DESC) {
      Collections.reverse(roots);
      answers.values().forEach(Collections::reverse);
    }

    Long parentId = query.parentId();
    if (parentId != null) {
      List<MessageView> thread = answers.getOrDefault(parentId, List.of());
      List<CommentDto> items =
          page(thread, query).stream().map(m -> toComment(m, parentId, List.of())).toList();
      return new CommentListResponse(items, total, thread.size(), query.page(), query.size());
    }
    List<CommentDto> items =
        page(roots, query).stream()
            .map(root ->
                toComment(
                    root,
                    null,
                    answers.getOrDefault(root.id(), List.of()).stream()
                        .map(answer -> toComment(answer, root.id(), List.of()))
                        .toList()))
            .toList();
    return new CommentListResponse(
        items, total, roots.size(), query.page(), query.paginated() ? query.size() : roots.size());
  }

  /** The first message of the thread this one answers, however deep; itself when it answers none. */
  private static MessageView rootOf(MessageView message, Map<Long, MessageView> bySeq) {
    MessageView root = message;
    // An answer is always after what it answers: the places only go down.
    for (Long seq = root.replyToSeq(); seq != null && seq < root.seq(); seq = root.replyToSeq()) {
      MessageView parent = bySeq.get(seq);
      if (parent == null) {
        break;
      }
      root = parent;
    }
    return root;
  }

  private static List<MessageView> page(List<MessageView> all, CommentListQuery query) {
    if (!query.paginated()) {
      return all;
    }
    int from = (int) Math.min((long) query.page() * query.size(), all.size());
    return all.subList(from, Math.min(from + query.size(), all.size()));
  }

  private static CommentDto toComment(
      MessageView message, @Nullable Long parentId, List<CommentDto> replies) {
    User author = Objects.requireNonNull(message.author());
    String text = message.text();
    return new CommentDto(
        TsidUtils.toString(message.id()),
        text == null ? "" : text,
        PublicUserDto.from(author),
        message.createdAt(),
        parentId == null ? null : TsidUtils.toString(parentId),
        replies,
        replies.size(),
        message.mask() != null);
  }

  @Transactional(Transactional.TxType.MANDATORY)
  public CommentDto create(Ride ride, CommentRequest request) {
    WritableConversation conversation = access.requireWritableRideDiscussion(ride);
    Long replyToSeq = null;
    Long parentId = null;
    if (request.parentId() != null) {
      parentId = TsidUtils.toLong(request.parentId());
      replyToSeq =
          messageRepository
              .findById(conversation.readable(), parentId)
              .map(Message::getSeq)
              .orElseThrow(() -> new NotFoundException(EntityType.COMMENT, request.parentId()));
    }
    Message message =
        writer.send(
            conversation,
            pedalonsContext.getUser(),
            UUID.randomUUID(),
            request.content(),
            replyToSeq);
    return toComment(
        messageService.views(conversation.readable(), List.of(message)).getFirst(),
        parentId,
        List.of());
  }

  /**
   * Deletes one's own, or anyone's when organizing the team — which an application needs the {@code
   * content} scope for, as for a comment (docs/LEDGER_*.md API-270). The answers stay, under a
   * tombstone. One that is not there is refused like one that is someone else's, as for a comment.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void delete(Ride ride, Long messageId) {
    ReadableConversation conversation =
        access.findRideDiscussion(ride).orElseThrow(ForbiddenException::new);
    conversationRepository.lock(conversation);
    Message message =
        messageRepository.findById(conversation, messageId).orElseThrow(ForbiddenException::new);
    User author = message.getAuthor();
    boolean own = author != null && author.getId().equals(pedalonsContext.getUserId());
    if (!own && !(conversation.isOrganizer() && callerSession.allows(OAuthScope.CONTENT))) {
      throw new ForbiddenException();
    }
    writer.erase(conversation, message);
  }

  /** How many messages each of these rides' discussions holds: see {@code CommentCountLookup}. */
  public Map<Long, Integer> count(Long domainId, Set<Long> rideIds) {
    return messageRepository.countInDiscussions(domainId, new HashSet<>(rideIds));
  }
}
