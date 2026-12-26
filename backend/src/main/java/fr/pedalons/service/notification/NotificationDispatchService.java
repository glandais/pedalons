package fr.pedalons.service.notification;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.notification.Notification;
import fr.pedalons.domain.notification.NotificationDelivery;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.notification.NotificationPreference;
import fr.pedalons.domain.notification.TeamCommentWebhookDelivery;
import fr.pedalons.domain.notification.TeamWebhookDelivery;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.repository.notification.NotificationDeliveryRepository;
import fr.pedalons.repository.notification.NotificationEventRepository;
import fr.pedalons.repository.notification.NotificationPreferenceRepository;
import fr.pedalons.repository.notification.NotificationRepository;
import fr.pedalons.repository.notification.NotificationSettingsRepository;
import fr.pedalons.repository.notification.NotificationTeamMuteRepository;
import fr.pedalons.repository.notification.TeamCommentWebhookDeliveryRepository;
import fr.pedalons.repository.notification.TeamCommentWebhookRepository;
import fr.pedalons.repository.notification.TeamWebhookDeliveryRepository;
import fr.pedalons.repository.notification.TeamWebhookRepository;
import fr.pedalons.repository.platform.DomainAliasRepository;
import fr.pedalons.repository.platform.DomainRepository;
import fr.pedalons.repository.ride.RideParticipationRepository.RegisteredStart;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.notification.NotificationRecipientResolver.Resolution;
import fr.pedalons.service.notification.event.CommentOnPublication;
import fr.pedalons.service.notification.event.CommentReplied;
import fr.pedalons.service.notification.event.FoldedEdit;
import fr.pedalons.service.notification.event.NotificationEvent;
import fr.pedalons.service.notification.event.RideUpdated;
import fr.pedalons.service.notification.event.TeamInvited;
import io.hypersistence.tsid.TSID;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.hibernate.Session;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.ObjectMapper;

/**
 * Stage 2 of the notification pipeline: turns one queued event into one inbox row per recipient
 * and one delivery row per recipient and enabled out-of-app channel.
 *
 * <p>The claim and the fan-out are separate transactions, as in {@code UserExportService}: the row
 * lock is held for the claim only. The fan-out is one transaction, so an event is either fully
 * fanned out or not at all — never half a team notified and the other half retried into
 * duplicates. {@code uk_notifications_event_recipient} backs that up.
 */
@ApplicationScoped
public class NotificationDispatchService {

  private static final Logger LOG = Logger.getLogger(NotificationDispatchService.class);

  private static final Duration MAX_BACKOFF = Duration.ofHours(6);

  /** Announcements signed by the team, whoever published. */
  private static final Set<NotificationType> PUBLISHED_TYPES =
      Set.of(
          NotificationType.RIDE_PUBLISHED,
          NotificationType.TRIP_PUBLISHED,
          NotificationType.POST_PUBLISHED);

  /** When the daily digest leaves, in the recipient's time zone. */
  static final LocalTime DIGEST_TIME = LocalTime.of(7, 0);

  @Inject NotificationEventRepository eventRepository;
  @Inject NotificationRepository notificationRepository;
  @Inject NotificationDeliveryRepository deliveryRepository;
  @Inject NotificationPreferenceRepository preferenceRepository;
  @Inject NotificationTeamMuteRepository teamMuteRepository;
  @Inject NotificationSettingsRepository settingsRepository;
  @Inject TeamWebhookRepository webhookRepository;
  @Inject TeamWebhookDeliveryRepository webhookDeliveryRepository;
  @Inject TeamCommentWebhookRepository commentWebhookRepository;
  @Inject TeamCommentWebhookDeliveryRepository commentWebhookDeliveryRepository;
  @Inject NotificationRecipientResolver resolver;
  @Inject NotificationChannels channels;
  @Inject UserRepository userRepository;
  @Inject DomainRepository domainRepository;
  @Inject DomainAliasRepository domainAliasRepository;
  @Inject ObjectMapper objectMapper;

  @ConfigProperty(name = "pedalons.notifications.max-attempts", defaultValue = "3")
  int maxAttempts;

  /** Through the CDI proxy, where the field itself reads 0. */
  int maxAttempts() {
    return maxAttempts;
  }

  @ConfigProperty(name = "pedalons.notifications.backoff-seconds", defaultValue = "60")
  int backoffSeconds;

  @ConfigProperty(name = "pedalons.notifications.stuck-after-minutes", defaultValue = "15")
  int stuckAfterMinutes;

  /**
   * How long a comment waits before the team's comments webhook posts it (NOTIF-23): there is no
   * edit, so a typo is fixed by deleting and writing again — and a comment deleted within the grace
   * never leaves.
   */
  @ConfigProperty(
      name = "pedalons.notifications.comment-webhook.delay-seconds",
      defaultValue = "120")
  int commentDelaySeconds;

  /**
   * Claims and fans out at most one pending event. Returns whether one was claimed, so the
   * scheduler can drain a backlog within a tick.
   *
   * <p>No {@code @Transactional}: each step opens its own.
   */
  public boolean dispatchOne() {
    Optional<Long> claimed = claimNextPending();
    if (claimed.isEmpty()) {
      return false;
    }
    long eventId = claimed.get();
    try {
      QuarkusTransaction.requiringNew()
          .call(() -> {
            fanOut(eventId);
            return null;
          });
    } catch (Exception e) {
      LOG.errorf(e, "Notification event %s failed", TsidUtils.toString(eventId));
      markFailed(eventId, e);
    }
    return true;
  }

  Optional<Long> claimNextPending() {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          Long id = eventRepository.findNextDueIdSkipLocked(Instant.now());
          if (id == null) {
            return Optional.<Long>empty();
          }
          if (!eventRepository.claim(id, Instant.now())) {
            return Optional.<Long>empty();
          }
          // The dedup key stays held until the fan-out commits, even for a type that coalesces:
          // giving it back here let an edit made before the fan-out's read queue an event whose
          // "state before" the riders were never told (docs/LEDGER_*.md NOTIF-11).
          return Optional.of(id);
        });
  }

  void fanOut(long eventId) throws Exception {
    // Before any read of the subject. An edit that folded into this event has committed once the
    // lock is ours; a later one waits, then queues an event of its own, whose "state before" is
    // the one read here (docs/LEDGER_*.md NOTIF-11).
    if (!eventRepository.lockClaimed(eventId)) {
      LOG.debugf("Notification event %s already finished", TsidUtils.toString(eventId));
      return;
    }
    NotificationEventEntry entry = eventRepository.findById(eventId);
    NotificationEvent event =
        objectMapper.treeToValue(
            entry.getPayload(), NotificationEvent.recordClass(entry.getType()));
    // Read under the lock: every committed fold is there (docs/LEDGER_*.md NOTIF-27).
    List<FoldedEdit> folded =
        entry.getFoldedEdits() == null
            ? List.of()
            : List.of(objectMapper.treeToValue(entry.getFoldedEdits(), FoldedEdit[].class));
    Instant now = Instant.now();

    // A deactivated domain notifies nobody, not even the inbox: its site and its links are down.
    // Dropped rather than held, or its reactivation would announce weeks of stale news at once
    // (docs/LEDGER_*.md API-313).
    Optional<Resolution> resolution =
        domainRepository.findActiveById(entry.getDomainId()).isPresent()
            ? resolver.resolve(event, folded, entry.getActorId(), entry.getCreatedAt())
            : Optional.empty();
    if (resolution.isEmpty()) {
      LOG.debugf("Notification %s skipped: no longer relevant", entry.getDedupKey());
      entry.setStatus(NotificationEventStatus.SKIPPED);
      entry.setProcessedAt(now);
      releaseDedupKey(entry);
      return;
    }
    deliver(entry, event, resolution.get(), folded, now);
  }

  /**
   * Sends a message to registered riders (docs/LEDGER_*.md NOTIF-33) — the whole pipeline in the
   * caller's transaction: queued, claimed, fanned out and DONE before it commits. Never left
   * PENDING: a release without {@code MESSAGE}, still running during a rolling deploy, would read
   * an edit that changed nothing and drop it. An error rolls the lot back and the sender retries.
   *
   * @param riders who is written to, the sender and those who blocked them already left out
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void sendRideMessage(Ride ride, List<RegisteredStart> riders, User sender, String text) {
    Instant now = Instant.now();
    RideUpdated event =
        RideUpdated.message(
            ride.getId(),
            ride.getDateTime(),
            ride.getStart() == null ? null : ride.getStart().getId(),
            TSID.Factory.getTsid().toLong());
    eventRepository.insertIfAbsent(
        ride.getTeam().getDomain().getId(),
        event.type(),
        event.dedupKey(),
        objectMapper.writeValueAsString(event),
        sender.getId(),
        ride.getTeam().getId(),
        now);
    NotificationEventEntry entry =
        eventRepository.find("dedupKey", event.dedupKey()).singleResult();
    Long eventId = entry.getId();
    eventRepository.claim(eventId, now);
    eventRepository.getEntityManager().refresh(entry);
    deliver(entry, event, resolver.resolveMessage(ride, riders, text), List.of(), now);
  }

  /**
   * Tells of a request to join a team, or of its answer (docs/LEDGER_*.md API-341), the whole
   * pipeline in the caller's transaction as {@link #sendRideMessage}: a release without the {@code
   * JOIN_*} changes must never find the event waiting. In the inbox and on the phone, never by
   * e-mail nor on the team's webhook.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void sendJoinRequest(TeamJoinRequest request, NotificationChange change) {
    Instant now = Instant.now();
    TeamInvited event = TeamInvited.joinRequest(request.getId(), change);
    Team team = request.getTeam();
    // Only the question is signed: an answer never says who decided.
    Long actorId = change == NotificationChange.JOIN_REQUESTED ? request.getUser().getId() : null;
    eventRepository.insertIfAbsent(
        team.getDomain().getId(),
        event.type(),
        event.dedupKey(),
        objectMapper.writeValueAsString(event),
        actorId,
        team.getId(),
        now);
    NotificationEventEntry entry =
        eventRepository.find("dedupKey", event.dedupKey()).singleResult();
    eventRepository.claim(entry.getId(), now);
    eventRepository.getEntityManager().refresh(entry);
    deliver(entry, event, resolver.resolveJoinRequest(request, change), List.of(), now);
  }

  /** The rest of a fan-out, once who receives what is known: rows, deliveries, DONE. */
  private void deliver(
      NotificationEventEntry entry,
      NotificationEvent event,
      Resolution resolution,
      List<FoldedEdit> folded,
      Instant now) {
    snapshot(entry, resolution, folded);

    List<User> recipients = recipients(resolution.recipients(), entry, folded);
    if (entry.getType().isBroadcast() && !recipients.isEmpty()) {
      Set<Long> muted =
          teamMuteRepository.findMutedUserIds(
              resolution.team().getId(), recipients.stream().map(User::getId).toList());
      recipients.removeIf(user -> muted.contains(user.getId()));
    }
    Set<NotificationChannel> available = EnumSet.noneOf(NotificationChannel.class);
    available.addAll(channels.available());
    // A message is read in the inbox and on the phone, never by e-mail, wherever e-mail is on
    // (docs/LEDGER_*.md NOTIF-33).
    if (resolution.changes().contains(NotificationChange.MESSAGE)
        || resolution.changes().stream().anyMatch(NotificationChange::isJoinRequest)) {
      available.remove(NotificationChannel.EMAIL);
    }
    Map<Long, Map<NotificationChannel, Boolean>> overrides =
        available.isEmpty() || recipients.isEmpty()
            ? Map.of()
            : overrides(entry.getType(), recipients);
    Set<Long> digestReaders =
        available.contains(NotificationChannel.EMAIL)
                && !entry.getType().isUrgent()
                && !recipients.isEmpty()
            ? settingsRepository.findDigestUserIds(recipients.stream().map(User::getId).toList())
            : Set.of();

    // Notifications first, deliveries after: two runs of same-table inserts batch; interleaving
    // them would flush a batch of one at every switch.
    notificationRepository.getEntityManager().unwrap(Session.class).setJdbcBatchSize(100);
    List<Notification> notifications = new ArrayList<>(recipients.size());
    for (User recipient : recipients) {
      Notification notification = new Notification(entry, recipient, now);
      // Their group's start, when it is not the event's (docs/LEDGER_*.md NOTIF-13).
      Instant own = resolution.recipientDateTimes().get(recipient.getId());
      if (own != null && !own.equals(entry.getSubjectDateTime())) {
        notification.setSubjectDateTime(own);
      }
      // What changed for them alone, when it is not the event's list (docs/LEDGER_*.md NOTIF-20).
      List<NotificationChange> ownChanges = resolution.recipientChanges().get(recipient.getId());
      if (ownChanges != null && !ownChanges.equals(entry.changeList())) {
        notification.setChangeList(ownChanges);
      }
      // Frozen with the date (docs/LEDGER_*.md NOTIF-15): the inbox stops counting it from then.
      Instant expiry = resolution.expiresAt();
      notification.setExpiresAt(
          expiry != null
              ? expiry
              : entry.getType().expiresAt(notification.effectiveSubjectDateTime()));
      notificationRepository.persist(notification);
      notifications.add(notification);
    }
    int deliveries = 0;
    for (Notification notification : notifications) {
      User recipient = notification.getRecipient();
      Map<NotificationChannel, Boolean> userOverrides =
          overrides.getOrDefault(recipient.getId(), Map.of());
      for (NotificationChannel channel : available) {
        boolean enabled =
            userOverrides.getOrDefault(channel, entry.getType().isEnabledByDefault(channel));
        if (enabled) {
          NotificationDelivery delivery = new NotificationDelivery(notification, channel, now);
          if (channel == NotificationChannel.EMAIL && digestReaders.contains(recipient.getId())) {
            delivery.setDigest(true);
            delivery.setNextAttemptAt(nextDigest(now, recipient.getTimezone()));
          }
          deliveryRepository.persist(delivery);
          deliveries++;
        }
      }
    }
    boolean relayed = queueWebhook(entry, resolution, now);
    boolean commented = queueCommentWebhook(event, entry, resolution, now);

    entry.setStatus(NotificationEventStatus.DONE);
    entry.setProcessedAt(now);
    entry.setErrorMessage(null);
    if (event.coalescesWhilePending()) {
      // Now and not at the claim: this commit is what ends the wait of an edit that wants to fold.
      releaseDedupKey(entry);
    }
    LOG.infof(
        "Notification %s: %d recipient(s), %d delivery(ies)%s",
        entry.getDedupKey(),
        notifications.size(),
        deliveries,
        (relayed ? ", team webhook" : "") + (commented ? ", comments webhook" : ""));
  }

  /**
   * Queues the event for the team's webhook, when the type is one a team channel wants to read and
   * the team has an enabled webhook. Independent of the recipients: a ride published in a team whose
   * members all muted it is still news in its chat.
   */
  private boolean queueWebhook(NotificationEventEntry entry, Resolution resolution, Instant now) {
    if (!entry.getType().isRelayedToTeamWebhook() || !resolution.relayedToTeam()) {
      return false;
    }
    return webhookRepository
        .findByTeam(resolution.team().getId())
        .filter(webhook -> webhook.isEnabled())
        .map(webhook -> {
          webhookDeliveryRepository.persist(new TeamWebhookDelivery(entry, webhook, now));
          return true;
        })
        .orElse(false);
  }

  /**
   * Queues a comment for the team's comments webhook (NOTIF-23), when it was written on a ride or a
   * trip (a stage's thread is its trip's) and the team has an enabled one. Independent of the
   * recipients, like {@link #queueWebhook}: a comment on one's own ride is still news in the chat.
   * One query per event. The text is not copied: it is read again when the post is made.
   */
  private boolean queueCommentWebhook(
      NotificationEvent event, NotificationEventEntry entry, Resolution resolution, Instant now) {
    Long commentId =
        switch (event) {
          case CommentReplied e -> e.commentId();
          case CommentOnPublication e -> e.commentId();
          default -> null;
        };
    if (commentId == null
        || (resolution.subjectType() != NotificationSubjectType.RIDE
            && resolution.subjectType() != NotificationSubjectType.TRIP)) {
      return false;
    }
    return commentWebhookRepository
        .findByTeam(resolution.team().getId())
        .filter(webhook -> webhook.isEnabled())
        .map(webhook -> {
          commentWebhookDeliveryRepository.persist(
              new TeamCommentWebhookDelivery(
                  entry, webhook, commentId, now, now.plusSeconds(commentDelaySeconds)));
          return true;
        })
        .orElse(false);
  }

  /** The next {@link #DIGEST_TIME} strictly after {@code now}, in the recipient's time zone. */
  static Instant nextDigest(Instant now, @Nullable String timezone) {
    ZonedDateTime local = now.atZone(NotificationTexts.zone(timezone));
    ZonedDateTime next = local.with(DIGEST_TIME);
    if (!next.isAfter(local)) {
      next = next.plusDays(1).with(DIGEST_TIME);
    }
    return next.toInstant();
  }

  /**
   * The resolver's audience minus the actor — nobody is notified of what they did themselves — and
   * minus duplicates, in a stable order. A ride update with folded edits has several actors: the
   * resolver has already decided for each of them (docs/LEDGER_*.md NOTIF-27).
   */
  private static List<User> recipients(
      List<User> candidates, NotificationEventEntry entry, List<FoldedEdit> folded) {
    boolean severalEdits = entry.getType() == NotificationType.RIDE_UPDATED && !folded.isEmpty();
    Long excluded = severalEdits ? null : entry.getActorId();
    Map<Long, User> byId = new LinkedHashMap<>();
    for (User user : candidates) {
      if (!user.isDeleted() && !user.getId().equals(excluded)) {
        byId.putIfAbsent(user.getId(), user);
      }
    }
    return new ArrayList<>(byId.values());
  }

  private Map<Long, Map<NotificationChannel, Boolean>> overrides(
      NotificationType type, List<User> recipients) {
    Map<Long, Map<NotificationChannel, Boolean>> overrides = new HashMap<>();
    for (NotificationPreference preference :
        preferenceRepository.findByTypeAndUsers(
            type, recipients.stream().map(User::getId).toList())) {
      overrides
          .computeIfAbsent(
              preference.getUser().getId(), k -> new EnumMap<>(NotificationChannel.class))
          .put(preference.getChannel(), preference.isEnabled());
    }
    return overrides;
  }

  /**
   * Freezes what the notification says and where its links go. The site is resolved from the team
   * — its pinned alias if it has an active one, else the domain — not from whichever host the
   * organiser happened to publish from.
   */
  private void snapshot(
      NotificationEventEntry entry, Resolution resolution, List<FoldedEdit> folded) {
    Team team = resolution.team();
    entry.setTeamSlug(team.getSlug());
    entry.setTeamName(team.getName());
    entry.setSubjectType(resolution.subjectType());
    entry.setSubjectSlug(resolution.subjectSlug());
    entry.setSubjectName(resolution.subjectName());
    entry.setStageSlug(resolution.stageSlug());
    entry.setSubjectDateTime(resolution.subjectDateTime());
    entry.setSubjectTimezone(resolution.subjectTimezone());
    entry.setExcerpt(resolution.excerpt());
    entry.setChangeList(resolution.changes());
    entry.setGroupNameList(resolution.groupNames());
    entry.setSubjectEndDate(resolution.endDate());
    // A publication speaks for the team: the API never names its author, so neither does its
    // announcement. The actor id stays — it still keeps the publisher out of the audience.
    // Edits by someone else folded in: no single author to name (docs/LEDGER_*.md NOTIF-27).
    if (entry.getActorId() != null
        && !PUBLISHED_TYPES.contains(entry.getType())
        && folded.stream().allMatch(edit -> Objects.equals(edit.actorId(), entry.getActorId()))) {
      User actor = userRepository.findById(entry.getActorId());
      entry.setActorName(actor != null ? actor.getDisplayName() : null);
    }
    domainAliasRepository
        .findActiveByPinnedTeam(team.getId())
        .ifPresentOrElse(
            alias -> {
              entry.setBaseUrl(alias.getBaseUrl());
              entry.setSiteName(alias.getName());
            },
            () -> {
              Domain domain = domainRepository.findById(entry.getDomainId());
              entry.setBaseUrl(domain.getBaseUrl());
              entry.setSiteName(domain.getName());
            });
  }

  void markFailed(long eventId, Exception cause) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          // Locked before it is read: an edit folding in meanwhile starts the attempts over.
          if (!eventRepository.lockClaimed(eventId)) {
            return;
          }
          NotificationEventEntry entry = eventRepository.findById(eventId);
          entry.setErrorMessage(truncate(cause.toString()));
          // Below the ceiling it goes back on the queue, after a backoff: retried within the
          // same tick, a transient fault would burn every attempt in milliseconds.
          requeueOrFail(entry, Instant.now().plus(backoff(backoffSeconds, entry.getAttempts())));
        });
  }

  /** Puts back on the queue the events a crash left in PROCESSING. */
  @Transactional
  public int recoverStuck() {
    Instant now = Instant.now();
    List<NotificationEventEntry> stuck =
        eventRepository.findStuck(now.minus(stuckAfterMinutes, ChronoUnit.MINUTES));
    int requeued = 0;
    for (NotificationEventEntry entry : stuck) {
      if (eventRepository.lockClaimed(entry.getId())) {
        // Read again under the lock: an edit folding in meanwhile starts the attempts over.
        eventRepository.getEntityManager().refresh(entry);
        requeueOrFail(entry, now);
        requeued++;
      }
    }
    return requeued;
  }

  private void requeueOrFail(NotificationEventEntry entry, Instant nextAttemptAt) {
    if (entry.getAttempts() >= maxAttempts) {
      entry.setStatus(NotificationEventStatus.FAILED);
      releaseDedupKey(entry);
    } else {
      entry.setStatus(NotificationEventStatus.PENDING);
      entry.setNextAttemptAt(nextAttemptAt);
    }
  }

  /**
   * "Notify once" is about notifications sent. An event that notified nobody gives its key back, so
   * the same change made again later — a ride published for real after a false start — is queued.
   */
  static void releaseDedupKey(NotificationEventEntry entry) {
    String suffix = "#" + TsidUtils.toString(entry.getId());
    if (!entry.getDedupKey().endsWith(suffix)) {
      entry.setDedupKey(entry.getDedupKey() + suffix);
    }
  }

  /** Exponential from {@code baseSeconds}, doubling per attempt already made, capped. */
  public static Duration backoff(int baseSeconds, int attempts) {
    Duration delay =
        Duration.ofSeconds(baseSeconds).multipliedBy(1L << Math.clamp(attempts - 1, 0, 20));
    return delay.compareTo(MAX_BACKOFF) > 0 ? MAX_BACKOFF : delay;
  }

  static String truncate(String message) {
    return message.length() <= 500 ? message : message.substring(0, 500);
  }
}
