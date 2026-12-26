package fr.pedalons.service.comment;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.comments.request.CommentListQuery;
import fr.pedalons.dto.comments.request.CommentRequest;
import fr.pedalons.dto.comments.response.CommentDto;
import fr.pedalons.dto.comments.response.CommentListResponse;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.comment.CommentRepository;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.repository.moderation.UserBlockRepository;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.service.messaging.RideCommentMessages;
import fr.pedalons.service.notification.NotificationPublisher;
import fr.pedalons.service.notification.event.CommentOnPublication;
import fr.pedalons.service.notification.event.CommentReplied;
import fr.pedalons.service.post.PostService;
import fr.pedalons.service.ride.RideService;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.team.TeamService;
import fr.pedalons.service.trip.TripService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class CommentService {

  @Inject CommentRepository commentRepository;

  @Inject PedalonsQueryContext pedalonsQueryContext;
  @Inject TeamService teamService;
  @Inject PostService postService;
  @Inject RouteService routeService;
  @Inject RideService rideService;
  @Inject TripService tripService;
  @Inject NotificationPublisher notificationPublisher;
  @Inject UserBlockRepository userBlockRepository;
  @Inject ContentReportRepository contentReportRepository;
  @Inject RideCommentMessages rideMessages;
  @Inject TeamRepository teamRepository;

  TeamEntity getTeamEntity(Team team, String slug, EntityType entityType) {
    if (entityType == EntityType.POST) {
      return postService.findBySlug(team, slug);
    } else if (entityType == EntityType.RIDE) {
      return rideService.findBySlug(team, slug);
    } else if (entityType == EntityType.ROUTE) {
      return routeService.findBySlug(team, slug);
    } else if (entityType == EntityType.TRIP) {
      return tripService.findBySlug(team, slug);
    } else if (entityType == EntityType.TRIP_STAGE) {
      return tripService.findStageBySlug(team, slug);
    }
    throw new NotFoundException(entityType, slug);
  }

  /** The whole comment tree, as this endpoint has always answered. */
  @Transactional
  @CheckAccess(entityType = EntityType.COMMENT, action = ActionType.LIST)
  public CommentListResponse listComments(String teamSlug, String slug, EntityType entityType) {
    return listComments(teamSlug, slug, entityType, CommentListQuery.ALL);
  }

  /**
   * Lists the comments of one entity, in one of three modes.
   *
   * <ul>
   *   <li><b>Unparameterized</b> ({@link CommentListQuery#ALL}): the whole tree in a single query,
   *       byte for byte what the endpoint returned before it took parameters. The web client still
   *       calls it that way, so this path must not change.
   *   <li><b>Paginated roots</b>: a page of top-level comments with their replies attached. The
   *       pagination is on the <em>roots</em> — paginating the flat comment list would cut threads in
   *       half and give "page 2" no meaning. Four queries, whatever the page size.
   *   <li><b>One thread</b> ({@code parentId}): a page of the replies of a single comment, for a
   *       client that renders a collapsed thread and expands it on demand.
   * </ul>
   *
   * <p>The {@code parentId} of the thread mode is matched against the resolved entity, so a comment
   * id belonging to another entity — hence another team, hence possibly another domain — yields an
   * empty page rather than someone else's thread.
   *
   * <p>In every mode the comments the reader must not see are masked in memory — see {@link
   * #maskFor}. The totals stay those of the database.
   */
  @Transactional
  @CheckAccess(entityType = EntityType.COMMENT, action = ActionType.LIST)
  public CommentListResponse listComments(
      String teamSlug, String slug, EntityType entityType, CommentListQuery query) {
    Team team = teamService.getTeam(teamSlug);
    TeamEntity teamEntity = getTeamEntity(team, slug, entityType);
    Long teamEntityId = teamEntity.getId();
    if (teamEntity instanceof Ride ride && team.isMessagingEnabled()) {
      return rideMessages.list(ride, query);
    }

    if (!query.paginated()) {
      return wholeTree(team, teamEntityId);
    }
    Long parentId = query.parentId();
    if (parentId != null) {
      return threadPage(team, teamEntityId, parentId, query);
    }
    return rootPage(team, teamEntityId, query);
  }

  /** One query, the tree built in memory — the shape every existing caller depends on. */
  private CommentListResponse wholeTree(Team team, Long teamEntityId) {
    List<Comment> allComments = commentRepository.findByTeamEntityId(teamEntityId);
    Predicate<Comment> masked = maskFor(team, allComments);

    Map<Long, List<Comment>> repliesByParentId = groupByParent(allComments);

    List<Comment> roots = allComments.stream().filter(c -> c.getParent() == null).toList();
    List<CommentDto> dtos = toDtos(roots, repliesByParentId, masked);

    return new CommentListResponse(dtos, allComments.size(), roots.size(), 0, roots.size());
  }

  private CommentListResponse rootPage(Team team, Long teamEntityId, CommentListQuery query) {
    List<Comment> roots =
        commentRepository.pageRoots(teamEntityId, query.page(), query.size(), query.sort());
    // Bounded by the page size, so the replies of a whole page cost one query — not one per root.
    List<Comment> replies =
        commentRepository.findRepliesByParentIds(
            roots.stream().map(Comment::getId).toList(), query.sort());
    List<Comment> loaded = new ArrayList<>(roots);
    loaded.addAll(replies);
    Predicate<Comment> masked = maskFor(team, loaded);
    Map<Long, List<Comment>> repliesByParentId = groupByParent(replies);

    List<CommentDto> dtos = toDtos(roots, repliesByParentId, masked);

    return new CommentListResponse(
        dtos,
        (int) commentRepository.countByTeamEntityId(teamEntityId),
        (int) commentRepository.countRoots(teamEntityId),
        query.page(),
        query.size());
  }

  private CommentListResponse threadPage(
      Team team, Long teamEntityId, Long parentId, CommentListQuery query) {
    List<Comment> replies =
        commentRepository.pageReplies(
            teamEntityId, parentId, query.page(), query.size(), query.sort());
    Predicate<Comment> masked = maskFor(team, replies);
    List<CommentDto> dtos =
        replies.stream()
            .filter(masked.negate())
            .map(reply -> CommentDto.from(reply, List.of()))
            .toList();

    return new CommentListResponse(
        dtos,
        (int) commentRepository.countByTeamEntityId(teamEntityId),
        (int) commentRepository.countReplies(teamEntityId, parentId),
        query.page(),
        query.size());
  }

  private static Map<Long, List<Comment>> groupByParent(List<Comment> comments) {
    return comments.stream()
        .filter(c -> c.getParent() != null)
        .collect(Collectors.groupingBy(c -> c.getParent().getId()));
  }

  /**
   * The roots with their replies, masked: a masked reply is dropped; a masked root is dropped too,
   * unless replies the reader may see hang from it — it then stays as a tombstone to carry them.
   */
  private static List<CommentDto> toDtos(
      List<Comment> roots, Map<Long, List<Comment>> repliesByParentId, Predicate<Comment> masked) {
    List<CommentDto> dtos = new ArrayList<>(roots.size());
    for (Comment root : roots) {
      List<CommentDto> replies =
          repliesByParentId.getOrDefault(root.getId(), List.of()).stream()
              .filter(masked.negate())
              .map(reply -> CommentDto.from(reply, List.of()))
              .toList();
      // An erased account's tombstone only exists to carry replies: with every one of them masked
      // for this reader, it would render as an empty "deleted comment" line.
      boolean emptyTombstone = root.getCreatedBy().isDeleted() && replies.isEmpty();
      if (!masked.test(root) && !emptyTombstone) {
        dtos.add(CommentDto.from(root, replies));
      } else if (!replies.isEmpty()) {
        dtos.add(CommentDto.masked(root, replies));
      }
    }
    return dtos;
  }

  /**
   * Which of the loaded comments this reader must not see: those whose author they blocked, those
   * they reported, and those hidden by reports unless they moderate the team.
   *
   * <p>Two queries per call whatever the number of comments — the ids the reader blocked, and the
   * ids among the loaded comments they reported. A third, the reader's role, only when a hidden
   * comment is actually on the page.
   */
  private Predicate<Comment> maskFor(Team team, Collection<Comment> loaded) {
    Long readerId = pedalonsQueryContext.getUserIdNullable();
    if (readerId == null || loaded.isEmpty()) {
      return comment -> false;
    }
    Set<Long> blocked = userBlockRepository.findBlockedIds(readerId);
    Set<Long> reported =
        contentReportRepository.findReportedTargetIds(
            readerId, ReportTargetType.COMMENT, loaded.stream().map(Comment::getId).toList());
    boolean anyHidden = loaded.stream().anyMatch(c -> c.getModerationHiddenAt() != null);
    boolean seesHidden = anyHidden && isModerator(team);
    return comment ->
        blocked.contains(comment.getCreatedBy().getId())
            || reported.contains(comment.getId())
            || (comment.getModerationHiddenAt() != null && !seesHidden);
  }

  /** The reader is the caller: their role comes from the request's memo (API-177). */
  private boolean isModerator(Team team) {
    return pedalonsQueryContext.isPlatformAdmin()
        || isOrganizer(pedalonsQueryContext.teamRole(team.getId()));
  }

  private static boolean isOrganizer(@Nullable TeamRole role) {
    return role != null && role.isOrganizer();
  }

  @Transactional
  @CheckAccess(entityType = EntityType.COMMENT, action = ActionType.CREATE)
  public CommentDto createComment(
      String teamSlug, String slug, EntityType entityType, CommentRequest request) {
    Team team = teamService.getTeam(teamSlug);
    TeamEntity teamEntity = getTeamEntity(team, slug, entityType);
    User creator = pedalonsQueryContext.getUser();
    // Under a shared lock: a comment written while messaging is being turned on would be left
    // behind.
    if (teamEntity instanceof Ride ride && teamRepository.lockMessagingEnabled(team.getId())) {
      return rideMessages.create(ride, request);
    }

    Comment parent = null;
    if (request.parentId() != null) {
      Long parentId = TsidUtils.toLong(request.parentId());
      parent =
          commentRepository
              .findByTeamIdAndId(team.getId(), parentId)
              .orElseThrow(() -> new NotFoundException(EntityType.COMMENT, request.parentId()));

      // Enforce 1-level threading
      if (parent.getParent() != null) {
        throw new BusinessException(ErrorCode.UNKNOWN);
      }

      // Ensure parent belongs to same entity
      if (!parent.getTeamEntity().getId().equals(teamEntity.getId())) {
        throw new BusinessException(ErrorCode.UNKNOWN);
      }
    }

    Comment comment =
        parent != null
            ? new Comment(creator, teamEntity, parent, request.content())
            : new Comment(creator, teamEntity, request.content());

    commentRepository.persistAndFlush(comment);
    // A reply already reaches the author of the comment it answers; only a new thread tells the
    // author of the ride, trip, post or route.
    notificationPublisher.publish(
        parent != null
            ? new CommentReplied(comment.getId())
            : new CommentOnPublication(comment.getId()),
        team,
        creator);

    return CommentDto.from(comment, List.of());
  }

  @Transactional
  @CheckAccess(entityType = EntityType.COMMENT, action = ActionType.DELETE)
  // params used by CommentAccessChecker
  public void deleteComment(String teamSlug, String slug, EntityType entityType, Long commentId) {
    Team team = teamService.getTeam(teamSlug);
    if (entityType == EntityType.RIDE && teamRepository.lockMessagingEnabled(team.getId())) {
      rideMessages.delete(rideService.findBySlug(team, slug), commentId);
      return;
    }
    Comment comment =
        commentRepository
            .findByTeamIdAndId(team.getId(), commentId)
            .orElseThrow(() -> new NotFoundException(EntityType.COMMENT, commentId));
    removeComment(comment);
  }

  /**
   * Deletes a comment with its replies, then the tombstone its parent may be left as. The only way
   * a comment is deleted, whether its author, an organizer or a moderator decides it. No access
   * check: the caller made it.
   *
   * @return the ids of every comment deleted, replies included
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public List<Long> removeComment(Comment comment) {
    Comment parent = comment.getParent();
    List<Long> removed = new ArrayList<>();
    deleteRecursive(comment, removed);
    if (parent != null) {
      // The last reply to an erased account's comment leaves nothing for the tombstone to carry.
      commentRepository.flush();
      commentRepository.deleteEmptyTombstones(List.of(parent.getId()));
    }
    return removed;
  }

  private void deleteRecursive(Comment comment, List<Long> removed) {
    commentRepository
        .findReplies(comment.getId())
        .forEach(reply -> deleteRecursive(reply, removed));
    removed.add(comment.getId());
    commentRepository.delete(comment);
  }
}
