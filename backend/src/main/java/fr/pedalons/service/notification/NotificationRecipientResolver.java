package fr.pedalons.service.notification;

import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.moderation.ContentReport;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ride.RideParticipation;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamInvitation;
import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.domain.team.UserTeam;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.Status;
import fr.pedalons.repository.comment.CommentRepository;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.repository.moderation.UserBlockRepository;
import fr.pedalons.repository.notification.NotificationEventRepository;
import fr.pedalons.repository.notification.NotificationRepository;
import fr.pedalons.repository.post.PostRepository;
import fr.pedalons.repository.ride.RideParticipationRepository;
import fr.pedalons.repository.ride.RideParticipationRepository.RegisteredStart;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.team.TeamInvitationRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.repository.trip.TripParticipationRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.comment.CommentThreads;
import fr.pedalons.service.notification.event.CommentOnPublication;
import fr.pedalons.service.notification.event.CommentReplied;
import fr.pedalons.service.notification.event.ContentReported;
import fr.pedalons.service.notification.event.FoldedEdit;
import fr.pedalons.service.notification.event.NotificationEvent;
import fr.pedalons.service.notification.event.PostPublished;
import fr.pedalons.service.notification.event.RideCancelled;
import fr.pedalons.service.notification.event.RideGroupRemoved;
import fr.pedalons.service.notification.event.RideJoined;
import fr.pedalons.service.notification.event.RidePublished;
import fr.pedalons.service.notification.event.RideReminder;
import fr.pedalons.service.notification.event.RideUpdated;
import fr.pedalons.service.notification.event.TeamInvited;
import fr.pedalons.service.notification.event.TripCancelled;
import fr.pedalons.service.notification.event.TripPublished;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Decides, for one event, what it is about and who hears of it — or that it no longer matters.
 *
 * <p>Reloads every entity rather than trusting the payload: between the business commit and this
 * tick a ride may have been unpublished, deleted, or its date may have passed. Each of those is an
 * {@link Optional#empty()}, which the dispatcher records as {@code SKIPPED}.
 *
 * <p>The switch below has no {@code default}: {@link NotificationEvent} is sealed, so a new event
 * record does not compile until it is handled here.
 */
@ApplicationScoped
public class NotificationRecipientResolver {

  /** Longest quote kept in the snapshot; the column holds 500. */
  static final int EXCERPT_LENGTH = 280;

  @Inject RideRepository rideRepository;
  @Inject TripRepository tripRepository;
  @Inject PostRepository postRepository;
  @Inject CommentRepository commentRepository;
  @Inject UserTeamRepository userTeamRepository;
  @Inject RideParticipationRepository rideParticipationRepository;
  @Inject TripParticipationRepository tripParticipationRepository;
  @Inject TeamInvitationRepository invitationRepository;
  @Inject UserRepository userRepository;
  @Inject ContentReportRepository contentReportRepository;
  @Inject UserBlockRepository userBlockRepository;
  @Inject NotificationEventRepository eventRepository;
  @Inject NotificationRepository notificationRepository;

  /**
   * Whether a route's arrival (WEB-253) or replacement (NOTIF-31) is told: read here too, so an
   * event queued while it was on and dispatched by a backend where it is off carries neither.
   */
  @org.eclipse.microprofile.config.inject.ConfigProperty(
      name = "pedalons.notifications.route-change.enabled",
      defaultValue = "true")
  boolean routeChangeNotifications;

  /**
   * What the notification points at, and who receives it. The actor is not yet removed.
   *
   * <p>The subject is described by value rather than by entity: an invitation is about a team,
   * which is not a {@link TeamEntity}.
   */
  public record Resolution(
      Team team,
      NotificationSubjectType subjectType,
      String subjectSlug,
      String subjectName,
      @Nullable Instant subjectDateTime,
      /** The zone {@code subjectDateTime} reads in — the subject's (docs/LEDGER_*.md API-60). */
      @Nullable String subjectTimezone,
      @Nullable String excerpt,
      List<NotificationChange> changes,
      List<User> recipients,
      /**
       * Recipient id → the start that concerns them, where it is not {@code subjectDateTime}: a
       * registered rider whose group leaves at its own time (docs/LEDGER_*.md NOTIF-13). Stored
       * on their inbox row; everyone else reads the event's.
       */
      Map<Long, Instant> recipientDateTimes,
      /**
       * Whether the team's webhook hears of it, for a type relayed there at all. False for a
       * change of a group's own time alone: the ride the team channel announced has not moved.
       */
      boolean relayedToTeam,
      /**
       * Recipient id → what changed for them, where it is not the event's {@code changes} (the
       * union, read by the team's webhook): a ride update tells each rider what concerns their
       * group (docs/LEDGER_*.md NOTIF-20). Stored on their inbox row.
       */
      Map<Long, List<NotificationChange>> recipientChanges,
      /**
       * When the notification stops counting as unread whatever its type says: an invitation's own
       * end (docs/LEDGER_*.md NOTIF-18). Null: the type decides.
       */
      @Nullable Instant expiresAt,
      /**
       * A ride's group names in the ride's display order, frozen for the team webhook's
       * announcement (docs/LEDGER_*.md NOTIF-22); empty for any other subject.
       */
      List<String> groupNames,
      /**
       * The last day of a trip, in its own zone, when it is not the day it leaves; null otherwise
       * (docs/LEDGER_*.md NOTIF-22).
       */
      @Nullable LocalDate endDate,
      /**
       * The stage of the subject trip whose thread the comment is on: what the notification opens
       * (docs/LEDGER_*.md MOB-273). Null for everything else.
       */
      @Nullable String stageSlug) {

    Resolution(
        Team team,
        NotificationSubjectType subjectType,
        String subjectSlug,
        String subjectName,
        @Nullable Instant subjectDateTime,
        @Nullable String subjectTimezone,
        @Nullable String excerpt,
        List<NotificationChange> changes,
        List<User> recipients) {
      this(
          team,
          subjectType,
          subjectSlug,
          subjectName,
          subjectDateTime,
          subjectTimezone,
          excerpt,
          changes,
          recipients,
          Map.of(),
          true,
          Map.of(),
          null,
          List.of(),
          null,
          null);
    }

    /** The same, with what the team webhook's announcement adds. */
    Resolution withWebhookDetails(List<String> names, @Nullable LocalDate end) {
      return new Resolution(
          team,
          subjectType,
          subjectSlug,
          subjectName,
          subjectDateTime,
          subjectTimezone,
          excerpt,
          changes,
          recipients,
          recipientDateTimes,
          relayedToTeam,
          recipientChanges,
          expiresAt,
          names,
          end,
          stageSlug);
    }

    /** The same, no longer counted as unread from {@code expiry} on. */
    Resolution withExpiresAt(Instant expiry) {
      return new Resolution(
          team,
          subjectType,
          subjectSlug,
          subjectName,
          subjectDateTime,
          subjectTimezone,
          excerpt,
          changes,
          recipients,
          recipientDateTimes,
          relayedToTeam,
          recipientChanges,
          expiry,
          groupNames,
          endDate,
          stageSlug);
    }

    /** The same, opened on {@code stage} of its subject trip; unchanged when there is none. */
    Resolution withStage(@Nullable TripStage stage) {
      if (stage == null) {
        return this;
      }
      return new Resolution(
          team,
          subjectType,
          subjectSlug,
          subjectName,
          subjectDateTime,
          subjectTimezone,
          excerpt,
          changes,
          recipients,
          recipientDateTimes,
          relayedToTeam,
          recipientChanges,
          expiresAt,
          groupNames,
          endDate,
          stage.getSlug());
    }

    /** The same, about another start: the one every recipient shares, a group's. */
    Resolution withSubjectDateTime(Instant dateTime) {
      return new Resolution(
          team,
          subjectType,
          subjectSlug,
          subjectName,
          dateTime,
          subjectTimezone,
          excerpt,
          changes,
          recipients,
          recipientDateTimes,
          relayedToTeam,
          recipientChanges,
          expiresAt,
          groupNames,
          endDate,
          stageSlug);
    }

    /** The start each recipient reads: their own if they have one, else the subject's. */
    public @Nullable Instant dateTimeFor(User recipient) {
      Instant own = recipientDateTimes.get(recipient.getId());
      return own != null ? own : subjectDateTime;
    }

    static Resolution of(
        TeamEntity subject,
        NotificationSubjectType type,
        @Nullable String excerpt,
        List<User> recipients) {
      return new Resolution(
          subject.getTeam(),
          type,
          subject.getSlug(),
          subject.getName(),
          // A ride is announced by its first departure (docs/LEDGER_*.md API-343).
          subject instanceof Ride ride ? ride.firstStart() : subject.getDateTime(),
          // The stored zone, else the team's for a row an older backend wrote without one.
          subject.getDateTime() != null ? subject.zone().getId() : null,
          excerpt,
          List.of(),
          recipients);
    }
  }

  /**
   * @param folded the edits folded into a ride update since it was queued; empty otherwise
   * @param actorId who caused the event, and {@code createdAt} when it was queued
   */
  public Optional<Resolution> resolve(
      NotificationEvent event, List<FoldedEdit> folded, @Nullable Long actorId, Instant createdAt) {
    Instant now = Instant.now();
    return switch (event) {
      case RidePublished e ->
          visible(rideRepository.findById(e.rideId()), Status.PUBLISHED)
              .filter(ride -> ride.firstStart().isAfter(now))
              .map(ride ->
                  toTeam(ride, NotificationSubjectType.RIDE)
                      .withWebhookDetails(groupNames(ride), null));
      case RideCancelled e ->
          e.withdrawal() == null
              ? visible(rideRepository.findById(e.rideId()), Status.CANCELLED)
                  .flatMap(ride -> resolveCancellation(ride, now))
              : resolveWithdrawal(e, createdAt, now);
      case TripPublished e ->
          live(tripRepository.findById(e.tripId()), Status.PUBLISHED, now)
              .map(trip ->
                  toTeam(trip, NotificationSubjectType.TRIP)
                      .withWebhookDetails(List.of(), endDate(trip)));
      case TripCancelled e ->
          live(tripRepository.findById(e.tripId()), Status.CANCELLED, now)
              .map(trip ->
                  Resolution.of(
                      trip,
                      NotificationSubjectType.TRIP,
                      null,
                      tripParticipationRepository.findRegisteredMemberUsers(trip.getId())));
      // A post has no date to have passed: its dateTime is when it was published.
      case PostPublished e ->
          Optional.ofNullable(postRepository.findById(e.postId()))
              .filter(post -> !post.isDeleted() && post.getStatus() == Status.PUBLISHED)
              .map(post -> toTeam(post, NotificationSubjectType.POST));
      case CommentReplied e -> resolveReply(commentRepository.findById(e.commentId()));
      // A group moved since the reminder was queued has another reminder of its own coming.
      case RideReminder e ->
          visible(rideRepository.findById(e.rideId()), Status.PUBLISHED)
              .flatMap(ride -> resolveReminder(ride, e, now));
      case RideUpdated e ->
          visible(rideRepository.findById(e.rideId()), Status.PUBLISHED)
              .flatMap(ride -> {
                // A message is never queued: the request that sends it fans it out itself (see
                // resolveMessage). Were one found here, its text and audience would be unknown.
                if (e.messageId() != null) {
                  return Optional.empty();
                }
                if (Boolean.TRUE.equals(e.reinstated())) {
                  return resolveReinstated(ride, now);
                }
                List<FoldedEdit> edits = new ArrayList<>();
                edits.add(new FoldedEdit(actorId, createdAt, e));
                edits.addAll(folded);
                return resolveUpdate(ride, edits, now);
              });
      case RideGroupRemoved e ->
          visible(rideRepository.findById(e.rideId()), Status.PUBLISHED)
              .filter(ride -> {
                Instant start = e.groupStartAt();
                return (start != null ? start : ride.firstStart()).isAfter(now);
              })
              .map(ride -> resolveGroupRemoved(ride, e));
      case RideJoined e ->
          resolveJoin(rideParticipationRepository.findById(e.participationId()), now);
      case CommentOnPublication e ->
          resolveCommentOnPublication(commentRepository.findById(e.commentId()));
      // A request to join is never queued: see resolveJoinRequest.
      case TeamInvited e ->
          e.change() != null
              ? Optional.empty()
              : resolveInvitation(invitationRepository.findById(e.invitationId()));
      case ContentReported e -> resolveReport(e);
    };
  }

  /** The ride's group names, in the order the API lists its groups (RideDto sorts on it). */
  private static List<String> groupNames(Ride ride) {
    return ride.getGroups().stream()
        .sorted(Comparator.comparingInt(RideGroup::getSortOrder))
        .map(RideGroup::getName)
        .toList();
  }

  /**
   * The day the trip's last live stage leaves, in the trip's zone; null without stage or when it is
   * the day the trip leaves.
   */
  private static @Nullable LocalDate endDate(Trip trip) {
    ZoneId zone = trip.zone();
    return trip.getStages().stream()
        .filter(s -> !s.isDeleted())
        .map(s -> s.getDateTime().atZone(zone).toLocalDate())
        .max(Comparator.naturalOrder())
        .filter(end -> !end.equals(trip.getDateTime().atZone(zone).toLocalDate()))
        .orElse(null);
  }

  /** The ride if it can be opened in {@code status}; whether it has left is each event's rule. */
  private static Optional<Ride> visible(@Nullable Ride ride, Status status) {
    return Optional.ofNullable(ride).filter(r -> !r.isDeleted() && r.getStatus() == status);
  }

  /**
   * A message to registered riders (docs/LEDGER_*.md NOTIF-33): the audience the sender chose, each
   * with their group's start, and the text as the quote. For the inbox and the riders' devices
   * alone, never the team's webhook.
   */
  Resolution resolveMessage(Ride ride, List<RegisteredStart> riders, String text) {
    Resolution base = toRegistered(ride, riders);
    return new Resolution(
        base.team(),
        base.subjectType(),
        base.subjectSlug(),
        base.subjectName(),
        base.subjectDateTime(),
        base.subjectTimezone(),
        excerpt(text),
        List.of(NotificationChange.MESSAGE),
        base.recipients(),
        base.recipientDateTimes(),
        false,
        Map.of(),
        null,
        List.of(),
        null,
        null);
  }

  /**
   * A request to join a team (docs/LEDGER_*.md API-341): the administrators — not the organizers,
   * not the platform — for a new one, the person for its answer. No excerpt: their message is in no
   * notification and on no lock screen.
   */
  Resolution resolveJoinRequest(TeamJoinRequest request, NotificationChange change) {
    Team team = request.getTeam();
    List<User> recipients =
        change == NotificationChange.JOIN_REQUESTED
            ? userTeamRepository.findModerators(team.getId()).stream()
                .filter(membership -> membership.getRole().isAdmin())
                .map(UserTeam::getUser)
                .toList()
            : List.of(request.getUser());
    return new Resolution(
        team,
        NotificationSubjectType.TEAM,
        team.getSlug(),
        team.getName(),
        null,
        null,
        null,
        List.of(change),
        recipients);
  }

  /** The registered riders whose own group has not left yet (docs/LEDGER_*.md API-343). */
  private List<RegisteredStart> ridersAhead(Ride ride, Instant now) {
    return rideParticipationRepository.findRegisteredMemberStarts(ride.getId()).stream()
        .filter(rider -> rider.startAt().isAfter(now))
        .toList();
  }

  /**
   * A cancellation, for the riders whose group has not left. The team's webhook hears of it only
   * while no group has.
   */
  private Optional<Resolution> resolveCancellation(Ride ride, Instant now) {
    boolean unstarted = ride.firstStart().isAfter(now);
    List<RegisteredStart> ahead = ridersAhead(ride, now);
    if (!unstarted && ahead.isEmpty()) {
      return Optional.empty();
    }
    Resolution base = toRegistered(ride, ahead);
    return Optional.of(
        new Resolution(
            base.team(),
            base.subjectType(),
            base.subjectSlug(),
            base.subjectName(),
            base.subjectDateTime(),
            base.subjectTimezone(),
            base.excerpt(),
            base.changes(),
            base.recipients(),
            base.recipientDateTimes(),
            unstarted,
            Map.of(),
            null,
            List.of(),
            null,
            null));
  }

  /** The reminder of one departure: the riders whose group leaves then, if it still does. */
  private Optional<Resolution> resolveReminder(Ride ride, RideReminder event, Instant now) {
    List<RegisteredStart> riders =
        ridersAhead(ride, now).stream()
            .filter(rider -> rider.startAt().equals(event.dateTime()))
            .toList();
    return riders.isEmpty()
        ? Optional.empty()
        : Optional.of(toRegistered(ride, riders).withSubjectDateTime(event.dateTime()));
  }

  private Resolution toTeam(TeamEntity subject, NotificationSubjectType type) {
    return Resolution.of(
        subject, type, null, userTeamRepository.findActiveMemberUsers(subject.getTeam().getId()));
  }

  /**
   * The given riders, each told the start of their own group (docs/LEDGER_*.md NOTIF-13). The event
   * keeps the ride's first departure — the team's webhook reads it, and so does a rider whose group
   * leaves then.
   */
  private static Resolution toRegistered(Ride ride, List<RegisteredStart> registered) {
    Resolution base =
        Resolution.of(
            ride,
            NotificationSubjectType.RIDE,
            null,
            registered.stream().map(RegisteredStart::user).toList());
    return new Resolution(
        base.team(),
        base.subjectType(),
        base.subjectSlug(),
        base.subjectName(),
        base.subjectDateTime(),
        base.subjectTimezone(),
        base.excerpt(),
        base.changes(),
        base.recipients(),
        ownStarts(ride, registered),
        true,
        Map.of(),
        null,
        List.of(),
        null,
        null);
  }

  /** Rider id → their group's start, for those whose group does not leave first. */
  private static Map<Long, Instant> ownStarts(Ride ride, List<RegisteredStart> registered) {
    Map<Long, Instant> starts = new HashMap<>();
    Instant first = ride.firstStart();
    for (RegisteredStart rider : registered) {
      if (!rider.startAt().equals(first)) {
        starts.put(rider.user().getId(), rider.startAt());
      }
    }
    return starts;
  }

  /**
   * A ride deleted or put back to draft (docs/LEDGER_*.md NOTIF-32), for its registered riders. It
   * cannot be opened any more, so the subject is the team — with the ride's name and date — and the
   * links lead to the team's agenda, never to a 404. Not relayed to the team webhook.
   *
   * <p>Dropped when the ride is on again — restored if it was deleted, and published: nobody was
   * told, so there is nothing to tell. Dropped too when it was cancelled from publication meanwhile:
   * that cancellation tells them itself. Cancelled straight from the draft, nothing else would — nor
   * when the ride had already been cancelled, told and reinstated before: that event still holds its
   * key, so only a cancellation queued since the withdrawal counts. A ride still deleted is told,
   * whatever its status says.
   */
  private Optional<Resolution> resolveWithdrawal(
      RideCancelled event, Instant createdAt, Instant now) {
    Ride ride = rideRepository.findById(event.rideId());
    if (ride == null) {
      return Optional.empty();
    }
    boolean overtaken =
        ride.getStatus() == Status.PUBLISHED
            || (ride.getStatus() == Status.CANCELLED
                && eventRepository.existsQueuedSince(
                    new RideCancelled(event.rideId()).dedupKey(), createdAt));
    // A deleted ride keeps its status: it counts only once restored.
    if (overtaken
        && (event.withdrawal() == RideCancelled.Withdrawal.UNPUBLISHED || !ride.isDeleted())) {
      return Optional.empty();
    }
    List<RegisteredStart> ahead = ridersAhead(ride, now);
    if (ahead.isEmpty()) {
      return Optional.empty();
    }
    Resolution base = toRegistered(ride, ahead);
    return Optional.of(
        new Resolution(
            base.team(),
            NotificationSubjectType.TEAM,
            base.team().getSlug(),
            base.subjectName(),
            base.subjectDateTime(),
            base.subjectTimezone(),
            null,
            List.of(),
            base.recipients(),
            base.recipientDateTimes(),
            false,
            Map.of(),
            null,
            List.of(),
            null,
            null));
  }

  /**
   * A ride that was called off is published again (docs/LEDGER_*.md NOTIF-32): for its registered
   * riders who were told it was off and not yet that it is back, each with their group's start.
   * Nobody else, and not relayed to the team webhook.
   */
  private Optional<Resolution> resolveReinstated(Ride ride, Instant now) {
    Set<Long> owed =
        notificationRepository.findRecipientsOwedReinstatement(
            ride.getTeam().getId(), ride.getId());
    if (owed.isEmpty()) {
      return Optional.empty();
    }
    List<RegisteredStart> told =
        ridersAhead(ride, now).stream()
            .filter(rider -> owed.contains(rider.user().getId()))
            .toList();
    if (told.isEmpty()) {
      return Optional.empty();
    }
    Resolution base = toRegistered(ride, told);
    return Optional.of(
        new Resolution(
            base.team(),
            base.subjectType(),
            base.subjectSlug(),
            base.subjectName(),
            base.subjectDateTime(),
            base.subjectTimezone(),
            null,
            List.of(NotificationChange.REINSTATED),
            base.recipients(),
            base.recipientDateTimes(),
            false,
            Map.of(),
            null,
            List.of(),
            null,
            null));
  }

  /**
   * The effect of the edits since the event was queued: {@code edits} in order, each with its actor,
   * its instant and the ride as it was before it. None — an edit undone, or a change of name only —
   * notifies nobody.
   *
   * <p>Each rider is compared with the states they may have seen (docs/LEDGER_*.md NOTIF-27): the
   * one before the first edit following their own last one, and, when they registered after that
   * edit, the one they registered in. Whoever made the last edit is not told.
   *
   * <p>A new meeting point concerns every registered rider; a new time only those whose own group
   * leaves at another time than before — the ride's date moved, a group with its own time stays
   * put, and a group's time moved alone is news to its riders only (docs/LEDGER_*.md NOTIF-13).
   * Each is told the new start of their group. An event queued without the groups' previous starts
   * (an older release) compares the ride's date and tells every registered rider, as it used to.
   *
   * <p>A route that arrived for a group that had none (WEB-253), or that replaced another one
   * (NOTIF-31), is told to the riders of that group alone, in the same notification as a time or
   * place change when both happened.
   *
   * <p>The event's change list is the union, or the net effect alone when the team's webhook, which
   * reads it, is to hear of it; each recipient is told only what concerns them, and
   * recipients with different sets get different notifications (NOTIF-20). The team's webhook hears
   * of a change of the ride itself only — its date or its meeting point, against the state before
   * the first edit.
   */
  private Optional<Resolution> resolveUpdate(Ride ride, List<FoldedEdit> edits, Instant now) {
    RideUpdated first = edits.getFirst().before();
    boolean rideMoved = rideMoved(ride, first);
    boolean placeMoved = placeMoved(ride, first);
    List<RegisteredStart> registered = ridersAhead(ride, now);
    Map<Long, Long> routes = groupRoutes(ride);
    // EnumSet keeps the declaration order: date, place, route.
    Set<NotificationChange> changes = EnumSet.noneOf(NotificationChange.class);
    if (rideMoved) {
      changes.add(NotificationChange.DATE_TIME);
    }
    if (placeMoved) {
      changes.add(NotificationChange.START_PLACE);
    }
    List<RegisteredStart> told = new ArrayList<>();
    Map<Long, List<NotificationChange>> recipientChanges = new HashMap<>();
    for (RegisteredStart rider : registered) {
      changes.addAll(changesSince(ride, rider, first, routes));
      Set<NotificationChange> own = changesFor(ride, rider, edits, routes);
      if (!own.isEmpty()) {
        if (!rideMoved && !placeMoved) {
          changes.addAll(own);
        }
        told.add(rider);
        recipientChanges.put(rider.user().getId(), List.copyOf(own));
      }
    }
    boolean relayed = (rideMoved || placeMoved) && ride.firstStart().isAfter(now);
    // Nobody to tell and nothing for the team channel: no event is kept for an empty audience.
    if (changes.isEmpty() || (told.isEmpty() && !relayed)) {
      return Optional.empty();
    }
    Resolution base = toRegistered(ride, told);
    return Optional.of(
        new Resolution(
            base.team(),
            base.subjectType(),
            base.subjectSlug(),
            base.subjectName(),
            base.subjectDateTime(),
            base.subjectTimezone(),
            null,
            List.copyOf(changes),
            base.recipients(),
            base.recipientDateTimes(),
            relayed,
            recipientChanges,
            null,
            List.of(),
            null,
            null));
  }

  /** What changed for one rider since the states they may have seen; empty: not told. */
  private static Set<NotificationChange> changesFor(
      Ride ride, RegisteredStart rider, List<FoldedEdit> edits, Map<Long, Long> routes) {
    Set<NotificationChange> changes = EnumSet.noneOf(NotificationChange.class);
    int since = 0;
    for (int i = 0; i < edits.size(); i++) {
      if (Objects.equals(edits.get(i).actorId(), rider.user().getId())) {
        since = i + 1;
      }
    }
    if (since == edits.size()) {
      return changes;
    }
    changes.addAll(changesSince(ride, rider, edits.get(since).before(), routes));
    if (rider.registeredAt().isAfter(edits.get(since).at())) {
      // Joined meanwhile: the ride they joined is the one before the next edit. States already over
      // by then were never theirs; without a next edit, they joined the ride as it is.
      edits.subList(since + 1, edits.size()).stream()
          .filter(edit -> edit.at().isAfter(rider.registeredAt()))
          .findFirst()
          .ifPresent(edit -> changes.addAll(changesSince(ride, rider, edit.before(), routes)));
    }
    return changes;
  }

  /** What differs, for one rider, between an earlier state and the ride now. */
  private static Set<NotificationChange> changesSince(
      Ride ride, RegisteredStart rider, RideUpdated before, Map<Long, Long> routes) {
    Set<NotificationChange> changes = EnumSet.noneOf(NotificationChange.class);
    if (retimed(ride, rider, before)) {
      changes.add(NotificationChange.DATE_TIME);
    }
    if (placeMoved(ride, before)) {
      changes.add(NotificationChange.START_PLACE);
    }
    Set<Long> routeless = before.previousRoutelessGroups();
    if (routeless != null
        && routeless.contains(rider.groupId())
        && routes.containsKey(rider.groupId())) {
      changes.add(NotificationChange.ROUTE);
    }
    // Both non-null and different: a route removed tells nobody.
    Map<Long, Long> previousRoutes = before.previousGroupRoutes();
    if (previousRoutes != null) {
      Long previous = previousRoutes.get(rider.groupId());
      Long current = routes.get(rider.groupId());
      if (previous != null && current != null && !previous.equals(current)) {
        changes.add(NotificationChange.ROUTE_CHANGED);
      }
    }
    return changes;
  }

  private static boolean rideMoved(Ride ride, RideUpdated before) {
    return !ride.getDateTime().equals(before.previousDateTime());
  }

  private static boolean placeMoved(Ride ride, RideUpdated before) {
    Long startPlaceId = ride.getStart() != null ? ride.getStart().getId() : null;
    return !Objects.equals(startPlaceId, before.previousStartPlaceId());
  }

  private static boolean retimed(Ride ride, RegisteredStart rider, RideUpdated before) {
    Map<Long, Instant> previousStarts = before.previousGroupStarts();
    if (previousStarts == null) {
      return rideMoved(ride, before);
    }
    // A group created since that state was joined at a later time: nothing to compare with.
    Instant previous = previousStarts.get(rider.groupId());
    return previous != null && !previous.equals(rider.startAt());
  }

  /** Group id → route id for the groups with one now, when routes are told at all. */
  private Map<Long, Long> groupRoutes(Ride ride) {
    if (!routeChangeNotifications) {
      return Map.of();
    }
    return ride.getGroups().stream()
        .filter(group -> group.getRoute() != null)
        .collect(Collectors.toMap(RideGroup::getId, group -> group.getRoute().getId()));
  }

  /**
   * The riders the removed group had, still in the team. One who registered again to another group
   * of the ride since has already found out, and is left alone. The group's name travels as the
   * excerpt and its start as the date — the group itself is gone.
   */
  private Resolution resolveGroupRemoved(Ride ride, RideGroupRemoved event) {
    Set<Long> registeredAgain =
        rideParticipationRepository.findRegisteredMemberUsers(ride.getId()).stream()
            .map(User::getId)
            .collect(Collectors.toSet());
    List<User> removed =
        event.userIds().stream()
            .filter(id -> !registeredAgain.contains(id))
            .map(userRepository::findById)
            .filter(Objects::nonNull)
            .filter(user -> !user.isDeleted())
            .toList();
    // The time they had registered for: the group's, the ride's for an event without it.
    Instant groupStart = event.groupStartAt();
    return Resolution.of(
            ride,
            NotificationSubjectType.RIDE,
            excerpt(event.groupName()),
            stillMembers(removed, ride.getTeam()))
        .withSubjectDateTime(groupStart != null ? groupStart : ride.firstStart());
  }

  /**
   * The ride's creator and the leader of the group joined — the two people for whom a new rider
   * changes something. Registrations are hard-deleted: a rider who left before this tick is not
   * found. The group's name travels as the excerpt, its start as the date.
   */
  private Optional<Resolution> resolveJoin(@Nullable RideParticipation participation, Instant now) {
    if (participation == null) {
      return Optional.empty();
    }
    RideGroup group = participation.getRideGroup();
    return visible(group.getRide(), Status.PUBLISHED)
        .filter(ride -> group.getStartAt().isAfter(now))
        .map(ride -> {
          List<User> organisers = new ArrayList<>();
          organisers.add(ride.getCreatedBy());
          // The capitaine, when the team has them: someone nobody sees as capitaine is not told
          // as one (docs/LEDGER_*.md API-237).
          User leader = group.effectiveLeader();
          if (leader != null) {
            organisers.add(leader);
          }
          // Who organises that group hears when it leaves (docs/LEDGER_*.md NOTIF-13).
          return Resolution.of(
                  ride,
                  NotificationSubjectType.RIDE,
                  excerpt(group.getName()),
                  stillMembers(organisers, ride.getTeam()))
              .withSubjectDateTime(group.getStartAt());
        });
  }

  /**
   * The author of what was commented on. Same rules as a reply: the thread must not be on a draft,
   * and the author must still belong to the team.
   */
  private Optional<Resolution> resolveCommentOnPublication(@Nullable Comment comment) {
    if (comment == null || comment.getParent() != null) {
      return Optional.empty();
    }
    // A stage's thread is its trip's: the trip's author is told (docs/LEDGER_*.md API-11).
    TeamEntity subject = CommentThreads.publicationOf(comment);
    NotificationSubjectType type = subjectType(subject);
    if (type == null || subject.isDeleted() || subject.getStatus() == Status.DRAFT) {
      return Optional.empty();
    }
    List<User> recipients = stillMembers(List.of(subject.getCreatedBy()), subject.getTeam());
    // An author who blocked the commenter hears nothing from them.
    recipients.removeIf(
        author -> userBlockRepository.isBlocked(author.getId(), comment.getCreatedBy().getId()));
    return Optional.of(
        Resolution.of(subject, type, excerpt(comment.getContent()), recipients)
            .withStage(CommentThreads.stageOf(comment)));
  }

  /**
   * The account the invited address belongs to on the team's domain, if there is one. The only type
   * whose recipient is, by definition, not a member — so the membership guard is inverted: someone
   * who joined in the meantime has nothing left to accept.
   */
  private Optional<Resolution> resolveInvitation(@Nullable TeamInvitation invitation) {
    if (invitation == null || !invitation.isPending() || invitation.isLapsed()) {
      return Optional.empty();
    }
    Team team = invitation.getTeam();
    if (team.isDeleted()) {
      return Optional.empty();
    }
    List<User> recipients =
        userRepository
            .findByEmailAndDomain(
                invitation.getDomainId(), invitation.getEmail().toLowerCase(Locale.ROOT))
            // Unverified, the account may be someone else's claim on the address: telling it who
            // invited whom to which team would leak exactly what the invitation token protects.
            .filter(user -> !user.isDeleted() && user.isEmailVerified())
            .filter(
                user -> userTeamRepository.findByUserAndTeam(user.getId(), team.getId()).isEmpty())
            .map(List::of)
            .orElse(List.of());
    return Optional.of(
        new Resolution(
                team,
                NotificationSubjectType.TEAM,
                team.getSlug(),
                team.getName(),
                null,
                null,
                null,
                List.of(),
                recipients)
            .withExpiresAt(invitation.getExpiresAt()));
  }

  /**
   * The moderators of the team a report was filed in, and the platform admins of its domain — never
   * a reporter nor the member the report is about. The event coalesces a burst of reports on one
   * target, so "a reporter" is every author of an open report on it, not only the first. When that member moderates the team, only the
   * team's other administrators hear of it; with none left, the platform admins alone do.
   *
   * <p>No excerpt: a push shows on the lock screen, and the subject is the team, whose queue the
   * notification opens. A target with no report left open, or gone with its team, notifies nobody.
   */
  private Optional<Resolution> resolveReport(ContentReported event) {
    // Any report still open: the first may have been decided while another folded into the event
    // (docs/LEDGER_*.md NOTIF-29).
    ContentReport report =
        contentReportRepository
            .findFirstOpen(event.teamId(), event.targetType(), event.targetId())
            .orElse(null);
    if (report == null) {
      return Optional.empty();
    }
    Team team = report.getTeam();
    if (team.isDeleted()) {
      return Optional.empty();
    }
    Long targetUserId = report.getTargetUser().getId();
    // The event stands for a burst: every report filed on this target in this team while it was
    // pending folded into it, and this is only one of them. None of their authors is told of it.
    Set<Long> reporterIds =
        contentReportRepository.findOpenReporterIds(
            team.getId(), report.getTargetType(), report.getTargetId());
    if (report.getReporter() != null) {
      reporterIds.add(report.getReporter().getId());
    }
    List<UserTeam> moderators = userTeamRepository.findModerators(team.getId());
    boolean targetModerates =
        moderators.stream().anyMatch(ut -> ut.getUser().getId().equals(targetUserId));
    // A report quoting a request to join is for administrators alone (docs/LEDGER_*.md API-341).
    boolean adminsOnly =
        targetModerates
            || contentReportRepository.areAllOpenAdminOnly(
                team.getId(), report.getTargetType(), report.getTargetId());
    List<User> recipients = new ArrayList<>();
    for (UserTeam moderator : moderators) {
      if (!adminsOnly || moderator.getRole().isAdmin()) {
        recipients.add(moderator.getUser());
      }
    }
    recipients.addAll(userRepository.findPlatformAdmins(team.getDomain().getId()));
    recipients.removeIf(
        user -> user.getId().equals(targetUserId) || reporterIds.contains(user.getId()));
    return Optional.of(
        new Resolution(
            team,
            NotificationSubjectType.REPORT,
            team.getSlug(),
            team.getName(),
            null,
            null,
            null,
            List.of(),
            recipients));
  }

  /** The live users of {@code candidates} who still belong to {@code team}. */
  private List<User> stillMembers(List<@Nullable User> candidates, Team team) {
    List<User> members = new ArrayList<>();
    for (User user : candidates) {
      if (user != null
          && !user.isDeleted()
          && userTeamRepository.findByUserAndTeam(user.getId(), team.getId()).isPresent()) {
        members.add(user);
      }
    }
    return members;
  }

  /**
   * A ride or trip still in the status the event announced, not deleted, and not in the past. The
   * date rule is what keeps a retroactive entry — or a mass import — from waking anyone up.
   */
  private static <T extends TeamEntity> Optional<T> live(
      @Nullable T entity, Status expected, Instant now) {
    return Optional.ofNullable(entity)
        .filter(e -> !e.isDeleted() && e.getStatus() == expected)
        .filter(e -> e.getDateTime().isAfter(now));
  }

  /**
   * The author of the parent comment, provided they are still a member of the team. Comments are
   * hard-deleted, so a reply removed before this tick is simply not found. A thread on a draft is
   * skipped: a draft is read by organisers only, and checking that per recipient buys little.
   */
  private Optional<Resolution> resolveReply(@Nullable Comment reply) {
    if (reply == null || reply.getParent() == null) {
      return Optional.empty();
    }
    // Unproxied, and a stage's thread resolved to its trip: see CommentThreads.
    TeamEntity subject = CommentThreads.publicationOf(reply);
    NotificationSubjectType type = subjectType(subject);
    if (type == null || subject.isDeleted() || subject.getStatus() == Status.DRAFT) {
      return Optional.empty();
    }
    User parentAuthor = reply.getParent().getCreatedBy();
    boolean stillMember =
        !parentAuthor.isDeleted()
            && userTeamRepository
                .findByUserAndTeam(parentAuthor.getId(), subject.getTeam().getId())
                .isPresent()
            // A member who blocked the replier hears nothing from them.
            && !userBlockRepository.isBlocked(parentAuthor.getId(), reply.getCreatedBy().getId());
    return Optional.of(
        Resolution.of(
                subject,
                type,
                excerpt(reply.getContent()),
                stillMember ? List.of(parentAuthor) : List.of())
            .withStage(CommentThreads.stageOf(reply)));
  }

  private static @Nullable NotificationSubjectType subjectType(TeamEntity entity) {
    return switch (entity) {
      case Ride ignored -> NotificationSubjectType.RIDE;
      case Trip ignored -> NotificationSubjectType.TRIP;
      case Post ignored -> NotificationSubjectType.POST;
      case Route ignored -> NotificationSubjectType.ROUTE;
      default -> null;
    };
  }

  static String excerpt(String content) {
    String flat = content.strip().replaceAll("\\s+", " ");
    return flat.length() <= EXCERPT_LENGTH
        ? flat
        : flat.substring(0, EXCERPT_LENGTH - 1).stripTrailing() + "…";
  }
}
