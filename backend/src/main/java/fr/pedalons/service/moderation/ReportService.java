package fr.pedalons.service.moderation;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.domain.ad.Ad;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ride.RideGroupStory;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.moderation.request.ReportRequest;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.ad.AdRepository;
import fr.pedalons.repository.comment.CommentRepository;
import fr.pedalons.repository.common.TeamEntityRepository;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.repository.notification.NotificationRepository;
import fr.pedalons.repository.post.PostRepository;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.repository.team.TeamJoinRequestRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.service.comment.CommentThreads;
import fr.pedalons.service.messaging.MessageReports;
import fr.pedalons.service.notification.NotificationPublisher;
import fr.pedalons.service.notification.event.ContentReported;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.team.TeamService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Files a member's report (App Store guideline 1.2).
 *
 * <p>A report is always filed in a team, and only about something the reporter can read there:
 * anything else is a {@code 404}, exactly as if the target did not exist. The reporter stops seeing
 * the target in their lists at once (see {@code TeamEntityRepository} and {@code CommentService});
 * at {@value #AUTO_HIDE_REPORTERS} distinct reporters it is hidden from every member but the team's
 * moderators, until one of them decides (see {@link ModerationService}).
 */
@ApplicationScoped
public class ReportService {

  /** Distinct members with an open report after which the content is hidden from members. */
  public static final int AUTO_HIDE_REPORTERS = 3;

  /** Longest copy of the reported text kept for the moderator, after-ride texts apart. */
  static final int EXCERPT_LENGTH = 1000;

  /**
   * The cut for a report of an after-ride text, the column's size: the evidence holds the whole
   * turnout and text, with the names before them (docs/LEDGER_*.md API-347).
   */
  static final int STORY_EXCERPT_LENGTH = 3000;

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject TeamService teamService;
  @Inject ContentReportRepository reportRepository;
  @Inject CommentRepository commentRepository;
  @Inject UserTeamRepository userTeamRepository;
  @Inject PostRepository postRepository;
  @Inject AdRepository adRepository;
  @Inject RideRepository rideRepository;
  @Inject TripRepository tripRepository;
  @Inject RouteRepository routeRepository;
  @Inject NotificationPublisher notificationPublisher;
  @Inject NotificationRepository notificationRepository;
  @Inject TeamJoinRequestRepository joinRequestRepository;
  @Inject RideGroupStoryRepository storyRepository;
  @Inject MessageReports messageReports;

  /** What a report is about, once proven readable by the reporter. */
  private record Target(
      User user,
      @Nullable String excerpt,
      @Nullable TeamEntity entity,
      @Nullable Comment comment,
      byte @Nullable [] quote) {

    Target(
        User user,
        @Nullable String excerpt,
        @Nullable TeamEntity entity,
        @Nullable Comment comment) {
      this(user, excerpt, entity, comment, null);
    }
  }

  /**
   * Files a report. Idempotent while it is open: the same reporter reporting the same target again in
   * the same team changes nothing until the moderators decided.
   *
   * @throws NotFoundException the team, or the target, is not readable by the caller
   * @throws BadRequestException {@code REPORT_SELF} when the caller reports themselves or their own
   *     content
   */
  @Logged
  @Transactional
  public void report(ReportRequest request) {
    User reporter = pedalonsContext.getUser();
    Team team = teamService.getTeam(request.teamSlug());
    Long targetId = TsidUtils.toLong(request.targetId());
    ReportTargetType type = request.targetType();
    Target message = null;
    if (type == ReportTargetType.MESSAGE
        || (type == ReportTargetType.COMMENT && team.isMessagingEnabled())) {
      // An application that shows the discussion of a ride as its comments reports a comment.
      message = messageTarget(team, targetId);
      if (message != null) {
        type = ReportTargetType.MESSAGE;
      }
    }

    String notificationId = request.notificationId();
    String joinRequestId = request.joinRequestId();
    if (joinRequestId != null && (notificationId != null || type != ReportTargetType.MEMBER)) {
      throw new BadRequestException();
    }
    String rideGroupId = request.rideGroupId();
    if (rideGroupId != null
        && (notificationId != null || joinRequestId != null || type != ReportTargetType.MEMBER)) {
      throw new BadRequestException();
    }
    // Who asks to join is not a member: not the member's branch of resolveTarget.
    Target target =
        joinRequestId != null
            ? joinRequestTarget(team, targetId, joinRequestId)
            : rideGroupId != null
                ? storyTarget(team, reporter, targetId, rideGroupId)
                : message != null ? message : resolveTarget(team, reporter, type, targetId);
    if (notificationId != null) {
      target = quotingMessage(target, team, reporter, type, notificationId);
    }
    if (target.user().getId().equals(reporter.getId())) {
      throw new BadRequestException(ErrorCode.REPORT_SELF);
    }
    // Idempotent, a double tap included: a second one while the first is open is a no-op.
    Optional<Long> reportId =
        reportRepository.insertIfAbsent(
            pedalonsContext.getDomainId(),
            team.getId(),
            reporter.getId(),
            type,
            targetId,
            target.user().getId(),
            request.reason(),
            blankToNull(request.message()),
            excerpt(target.excerpt(), rideGroupId != null ? STORY_EXCERPT_LENGTH : EXCERPT_LENGTH),
            target.quote(),
            joinRequestId != null,
            Instant.now());
    if (reportId.isEmpty()) {
      return;
    }

    hideIfReportedEnough(type, targetId, target);

    // No actor: the reporter is anonymous to the team.
    notificationPublisher.publish(
        new ContentReported(reportId.get(), team.getId(), type, targetId), team, null);
  }

  private Target resolveTarget(Team team, User reporter, ReportTargetType type, Long targetId) {
    boolean platformAdmin = pedalonsContext.isPlatformAdmin();
    return switch (type) {
      case MEMBER -> {
        requireMember(team, reporter, type, targetId);
        User member =
            userTeamRepository
                .findByUserAndTeam(targetId, team.getId())
                .map(UserTeam::getUser)
                .orElseThrow(() -> notFound(type, targetId));
        yield new Target(member, member.getDisplayName(), null, null);
      }
      // Resolved before: what is left is one the caller does not read.
      case MESSAGE -> throw notFound(type, targetId);
      case COMMENT -> {
        // Comments are a members-only surface: see CommentAccessChecker.
        requireMember(team, reporter, type, targetId);
        Comment comment =
            commentRepository
                .findByTeamIdAndId(team.getId(), targetId)
                .orElseThrow(() -> notFound(type, targetId));
        // The tombstone of an erased account has nothing left to report.
        if (comment.getCreatedBy().isDeleted()) {
          throw notFound(type, targetId);
        }
        // A stage's thread is read like its trip: see CommentThreads.
        TeamEntity parent = CommentThreads.publicationOf(comment);
        TeamEntityRepository<? extends TeamEntity, ?> repository = repositoryOf(parent);
        if (repository == null
            || repository
                .findByTeamAndId(
                    pedalonsContext.getDomainId(),
                    team.getId(),
                    reporter.getId(),
                    parent.getId(),
                    false,
                    platformAdmin)
                .isEmpty()) {
          throw notFound(type, targetId);
        }
        yield new Target(comment.getCreatedBy(), comment.getContent(), null, comment);
      }
      case POST, AD, RIDE, TRIP, ROUTE -> {
        if (type == ReportTargetType.AD) {
          // Ads are members-only: see AdAccessChecker.
          requireMember(team, reporter, type, targetId);
        }
        TeamEntity entity =
            repositoryOf(type)
                .findByTeamAndId(
                    pedalonsContext.getDomainId(),
                    team.getId(),
                    reporter.getId(),
                    targetId,
                    false,
                    platformAdmin)
                .orElseThrow(() -> notFound(type, targetId));
        String markdown = entity.getMarkdown().strip();
        String excerpt =
            markdown.isEmpty() ? entity.getName() : entity.getName() + " — " + markdown;
        yield new Target(entity.getCreatedBy(), excerpt, entity, null);
      }
    };
  }

  /** A message of a conversation of this team that the caller reads (docs/LEDGER_*.md MSG-2). */
  private @Nullable Target messageTarget(Team team, Long targetId) {
    return messageReports
        .find(team, targetId)
        .map(reported -> new Target(reported.author(), null, null, null, reported.quote()))
        .orElse(null);
  }

  /**
   * A report of someone asking to join (docs/LEDGER_*.md API-341): only who may read the request —
   * an administrator of the team or the platform, signed in as themselves — may report it, and
   * anyone else, an application included, is answered as for a member that does not exist.
   */
  private Target joinRequestTarget(Team team, Long targetId, String joinRequestId) {
    TeamRole role = pedalonsContext.teamRole(team.getId());
    if (pedalonsContext.isDelegated()
        || (!pedalonsContext.isPlatformAdmin() && (role == null || !role.isAdmin()))) {
      throw notFound(ReportTargetType.MEMBER, targetId);
    }
    TeamJoinRequest request =
        joinRequestRepository
            .findPendingById(team.getId(), TsidUtils.toLong(joinRequestId))
            .filter(r -> r.getUser().getId().equals(targetId) && !r.getUser().isDeleted())
            .orElseThrow(() -> notFound(ReportTargetType.MEMBER, targetId));
    User user = request.getUser();
    String message = request.getMessage();
    String name = user.getDisplayName();
    return new Target(user, message == null ? name : name + " — " + message, null, null);
  }

  /**
   * A report of a text written after a ride (docs/LEDGER_*.md API-347): only what the reporter can
   * read, and written last by the reported member — who may have left the team since, so not the
   * member's branch of {@link #resolveTarget}.
   */
  private Target storyTarget(Team team, User reporter, Long targetId, String rideGroupId) {
    ReportTargetType type = ReportTargetType.MEMBER;
    if (pedalonsContext.isDelegated()) {
      throw notFound(type, targetId);
    }
    requireMember(team, reporter, type, targetId);
    RideGroupStory story =
        storyRepository
            .findByGroup(TsidUtils.toLong(rideGroupId))
            .orElseThrow(() -> notFound(type, targetId));
    RideGroup group = story.getRideGroup();
    User author = story.getLastEditor();
    Ride ride =
        rideRepository
            .findByTeamAndId(
                pedalonsContext.getDomainId(),
                team.getId(),
                reporter.getId(),
                group.getRide().getId(),
                false,
                pedalonsContext.isPlatformAdmin())
            .filter(r -> r.getStatus() == Status.PUBLISHED)
            .orElseThrow(() -> notFound(type, targetId));
    if (!team.isEnableRideStories()
        || !group.hasLeft(Instant.now())
        || !author.getId().equals(targetId)
        || author.isDeleted()
        || story.getCreatedBy().isDeleted()) {
      throw notFound(type, targetId);
    }
    String excerpt =
        Stream.of(
                author.getDisplayName(),
                ride.getName() + ", " + group.getName(),
                story.getTurnout(),
                story.getText())
            .filter(Objects::nonNull)
            .collect(Collectors.joining(" — "));
    return new Target(author, excerpt, null, null);
  }

  /**
   * A member report about a message they wrote to the people registered to a ride
   * (docs/LEDGER_*.md NOTIF-33): the moderators get the text with the name. Only a message the
   * reporter received, of this team, written by the reported member.
   */
  private Target quotingMessage(
      Target target, Team team, User reporter, ReportTargetType type, String notificationId) {
    if (type != ReportTargetType.MEMBER) {
      throw new BadRequestException();
    }
    Long id = TsidUtils.toLong(notificationId);
    NotificationEventEntry message =
        notificationRepository
            .findMessage(id, reporter.getId(), team.getId(), target.user().getId())
            .orElseThrow(() -> notFound(type, target.user().getId()))
            .getEvent();
    return new Target(
        target.user(), target.user().getDisplayName() + " — " + message.getExcerpt(), null, null);
  }

  private void requireMember(Team team, User user, ReportTargetType type, Long targetId) {
    if (pedalonsContext.isPlatformAdmin()) {
      return;
    }
    // Always called for the reporter, who is the caller: the request's memo answers
    // (docs/LEDGER_*.md API-177).
    if (pedalonsContext.teamRole(team.getId()) == null) {
      throw notFound(type, targetId);
    }
  }

  /** At the threshold, hides the content from members until a moderator decides. */
  private void hideIfReportedEnough(ReportTargetType type, Long targetId, Target target) {
    if (type == ReportTargetType.MEMBER) {
      return;
    }
    TeamEntity entity = target.entity();
    Comment comment = target.comment();
    // Serialises the reports of one target: the count below then sees every report committed
    // before it, and two concurrent third reports cannot both stop at two (docs/LEDGER_*.md MOD-3).
    if (type == ReportTargetType.MESSAGE) {
      messageReports.lock(targetId);
    } else {
      reportRepository.lockReported(entity != null ? entity : Objects.requireNonNull(comment));
    }
    if (reportRepository.countOpenReporters(pedalonsContext.getDomainId(), type, targetId)
        < AUTO_HIDE_REPORTERS) {
      return;
    }
    if (type == ReportTargetType.MESSAGE) {
      messageReports.hide(targetId);
      return;
    }
    Instant now = Instant.now();
    if (entity != null && entity.getModerationHiddenAt() == null) {
      entity.setModerationHiddenAt(now);
    }
    if (comment != null && comment.getModerationHiddenAt() == null) {
      comment.setModerationHiddenAt(now);
    }
  }

  private TeamEntityRepository<? extends TeamEntity, ?> repositoryOf(ReportTargetType type) {
    return switch (type) {
      case POST -> postRepository;
      case AD -> adRepository;
      case RIDE -> rideRepository;
      case TRIP -> tripRepository;
      case ROUTE -> routeRepository;
      case COMMENT, MESSAGE, MEMBER ->
          throw new IllegalArgumentException("Not a publication: " + type);
    };
  }

  /** The repository of what a comment is on — null for anything that cannot carry comments. */
  private @Nullable TeamEntityRepository<? extends TeamEntity, ?> repositoryOf(TeamEntity entity) {
    return switch (entity) {
      case Post ignored -> postRepository;
      case Ride ignored -> rideRepository;
      case Trip ignored -> tripRepository;
      case Route ignored -> routeRepository;
      case Ad ignored -> adRepository;
      default -> null;
    };
  }

  private static NotFoundException notFound(ReportTargetType type, Long targetId) {
    EntityType entityType =
        switch (type) {
          case COMMENT, MESSAGE -> EntityType.COMMENT;
          case POST -> EntityType.POST;
          case AD -> EntityType.AD;
          case RIDE -> EntityType.RIDE;
          case TRIP -> EntityType.TRIP;
          case ROUTE -> EntityType.ROUTE;
          case MEMBER -> EntityType.USER;
        };
    return new NotFoundException(entityType, targetId);
  }

  private static @Nullable String blankToNull(@Nullable String message) {
    if (message == null || message.isBlank()) {
      return null;
    }
    return message.strip();
  }

  /** The reported text, cut to what the column holds. */
  static @Nullable String excerpt(@Nullable String text, int length) {
    if (text == null) {
      return null;
    }
    String stripped = text.strip();
    if (stripped.isEmpty()) {
      return null;
    }
    return stripped.length() <= length
        ? stripped
        : stripped.substring(0, length - 1).stripTrailing() + "…";
  }
}
