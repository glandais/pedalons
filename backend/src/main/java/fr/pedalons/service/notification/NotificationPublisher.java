package fr.pedalons.service.notification;

import fr.pedalons.domain.common.Publication;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Status;
import fr.pedalons.repository.notification.NotificationEventRepository;
import fr.pedalons.service.notification.event.FoldedEdit;
import fr.pedalons.service.notification.event.NotificationEvent;
import fr.pedalons.service.notification.event.PostPublished;
import fr.pedalons.service.notification.event.RideCancelled;
import fr.pedalons.service.notification.event.RidePublished;
import fr.pedalons.service.notification.event.RideUpdated;
import fr.pedalons.service.notification.event.TripCancelled;
import fr.pedalons.service.notification.event.TripPublished;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.function.Supplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/**
 * Stage 1 of the notification pipeline: queues a typed event in {@code notification_events}.
 *
 * <p>{@code MANDATORY}: the whole point is that the event commits or rolls back with the change that
 * caused it, so calling this outside a transaction is a bug worth failing loudly on. It only
 * inserts — recipients, texts and sending all happen later, off the request.
 */
@ApplicationScoped
public class NotificationPublisher {

  private static final Logger LOG = Logger.getLogger(NotificationPublisher.class);

  /**
   * Insert, lock the unfinished row, insert again: a fan-out that ended in between gave the key
   * back, so the second insert normally wins.
   */
  private static final int MAX_FOLD_ATTEMPTS = 3;

  /**
   * Set while a bulk job replays history through the ordinary services. A thread flag rather than a
   * request-scoped bean: {@code PublicationPublishScheduler} publishes with no request context
   * active, and the jobs that need silence run on a single thread.
   */
  private static final ThreadLocal<Boolean> SILENCED = ThreadLocal.withInitial(() -> false);

  @Inject NotificationEventRepository eventRepository;
  @Inject ObjectMapper objectMapper;

  /** An unpublish waits as long as a ride edit: published again meanwhile, it says nothing. */
  @ConfigProperty(name = "pedalons.notifications.update-delay-seconds", defaultValue = "300")
  int updateDelaySeconds;

  /**
   * Runs {@code work} without queuing any notification on this thread.
   *
   * <p>For imports, which create years of rides, trips and posts through the same services members
   * use: without this, the biketeam migration would announce every future ride and every post of
   * every club it brings over.
   */
  public <T> T silently(Supplier<T> work) {
    boolean previous = SILENCED.get();
    SILENCED.set(true);
    try {
      return work.get();
    } finally {
      SILENCED.set(previous);
    }
  }

  @Transactional(Transactional.TxType.MANDATORY)
  public void publish(NotificationEvent event, Team team, @Nullable User actor) {
    publish(event, team, actor, Duration.ZERO);
  }

  /**
   * Queues an event that will not be fanned out before {@code delay} has passed. For a type that
   * coalesces while pending, the delay is the window in which further edits fold into it.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void publish(NotificationEvent event, Team team, @Nullable User actor, Duration delay) {
    if (SILENCED.get()) {
      return;
    }
    String payload = json(event);
    Instant now = Instant.now();
    // A folded ride edit is kept with its actor and state before (docs/LEDGER_*.md NOTIF-27).
    // A ride back on is no edit: a second one folds without a trace.
    String foldedEdits =
        event instanceof RideUpdated update && !Boolean.TRUE.equals(update.reinstated())
            ? json(List.of(new FoldedEdit(actor != null ? actor.getId() : null, now, update)))
            : null;
    for (int attempt = 1; ; attempt++) {
      boolean queued =
          eventRepository.insertIfAbsent(
              team.getDomain().getId(),
              event.type(),
              event.dedupKey(),
              payload,
              actor != null ? actor.getId() : null,
              team.getId(),
              now,
              now.plus(delay));
      if (queued) {
        return;
      }
      if (!event.coalescesWhilePending()) {
        LOG.debugf("Notification %s already queued once, not again", event.dedupKey());
        return;
      }
      // Folded only into an event whose fan-out has not read the subject yet, and held until this
      // change commits: otherwise the dispatcher could announce the old state. Waits for a fan-out
      // in progress. docs/LEDGER_*.md NOTIF-10, NOTIF-11.
      if (eventRepository.foldIntoUnfinished(event.dedupKey(), foldedEdits)) {
        LOG.debugf("Notification %s folded into the unfinished one", event.dedupKey());
        return;
      }
      if (attempt == MAX_FOLD_ATTEMPTS) {
        // Each insert lost to another event, itself fanned out before it could be locked.
        LOG.warnf("Notification %s neither queued nor folded", event.dedupKey());
        return;
      }
    }
  }

  private String json(Object value) {
    try {
      return objectMapper.writeValueAsString(value);
    } catch (JacksonException e) {
      // Records of ids and instants cannot fail to serialize; if one does, that is a bug.
      throw new IllegalStateException("Cannot serialize " + value, e);
    }
  }

  /**
   * Maps a publication's status transition to its event, if it has one. The single place that
   * knows which transitions notify, called from the three publication services and from {@code
   * PublicationPublishScheduler}.
   *
   * @param before the status before the change, or null for a creation
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void publicationStatusChanged(
      Publication publication, @Nullable Status before, @Nullable User actor) {
    Status after = publication.getStatus();
    if (after == before) {
      return;
    }
    NotificationEvent event =
        switch (after) {
          case PUBLISHED -> {
            // Perhaps a ride its riders were told was off (docs/LEDGER_*.md NOTIF-32).
            if (before != null && publication instanceof Ride ride) {
              rideReinstated(ride, actor);
            }
            yield published(publication);
          }
          // Only what members could see can be cancelled on them: a draft cancelled, or a
          // publication created already cancelled, had no audience.
          case CANCELLED -> {
            if (before != Status.PUBLISHED) {
              yield null;
            }
            if (publication instanceof Ride ride) {
              releaseCancellation(ride);
            }
            yield cancelled(publication);
          }
          // Back to draft under its riders' feet: told as a cancellation, after a delay
          // (docs/LEDGER_*.md NOTIF-32). Rides only.
          case DRAFT -> {
            if (before == Status.PUBLISHED && publication instanceof Ride ride) {
              rideWithdrawn(ride, RideCancelled.Withdrawal.UNPUBLISHED, actor);
            }
            yield null;
          }
        };
    if (event != null) {
      publish(event, publication.getTeam(), actor);
    }
  }

  /**
   * A published ride leaves members' sight — deleted, or back to draft: its registered riders are
   * told it is off (docs/LEDGER_*.md NOTIF-32). Nothing when every group with someone registered
   * has left, or with nobody registered. A deletion goes at once, an unpublish after the delay of a ride edit.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void rideWithdrawn(Ride ride, RideCancelled.Withdrawal withdrawal, @Nullable User actor) {
    if (!hasRidersToTell(ride)) {
      return;
    }
    waitForFanOuts(ride);
    publish(
        new RideCancelled(ride.getId(), withdrawal),
        ride.getTeam(),
        actor,
        withdrawal == RideCancelled.Withdrawal.UNPUBLISHED
            ? Duration.ofSeconds(updateDelaySeconds)
            : Duration.ZERO);
  }

  /**
   * A ride is visible and PUBLISHED again — published, or restored: the registered riders who were
   * told it was off are told it is back on (docs/LEDGER_*.md NOTIF-32). Who they are is decided at
   * the dispatch, so nobody is told when the calling-off never went. No delay.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void rideReinstated(Ride ride, @Nullable User actor) {
    if (!hasRidersToTell(ride)) {
      return;
    }
    waitForFanOuts(ride);
    publish(
        RideUpdated.backOn(
            ride.getId(),
            ride.getDateTime(),
            ride.getStart() != null ? ride.getStart().getId() : null),
        ride.getTeam(),
        actor);
  }

  private static boolean hasRidersToTell(Ride ride) {
    Instant now = Instant.now();
    // A group still to leave with someone in it (docs/LEDGER_*.md API-343).
    return ride.getGroups().stream()
        .anyMatch(group -> group.getStartAt().isAfter(now) && !group.getParticipations().isEmpty());
  }

  /**
   * A published ride is cancelled: an earlier cancellation, sent, still holds the key and would
   * swallow this one (docs/LEDGER_*.md NOTIF-32). Done here rather than at the republication, so that
   * it also covers a ride a previous release put back. One still waiting keeps the key: it tells
   * this cancellation. The key of one being fanned out is waited for first.
   */
  private void releaseCancellation(Ride ride) {
    waitForFanOuts(ride);
    String key = new RideCancelled(ride.getId()).dedupKey();
    eventRepository
        .findSent(key)
        .ifPresent(sent -> {
          NotificationDispatchService.releaseDedupKey(sent);
          // Before the native insert of the new event.
          eventRepository.flush();
        });
  }

  /**
   * Locks the unfinished « off » and « back on » events of a ride until this change commits, waiting
   * for one being fanned out. A fan-out not started then reads the ride as this change leaves it; one
   * already running has its notifications committed before the event of this change exists. Without
   * it, a ride restored during the fan-out of its deletion could find nobody to tell, and its riders
   * would stay on « cancelled » (docs/LEDGER_*.md NOTIF-32). Always in the same order, so that two
   * changes of a ride cannot deadlock.
   */
  private void waitForFanOuts(Ride ride) {
    long id = ride.getId();
    for (NotificationEvent event :
        List.of(
            new RideCancelled(id),
            new RideCancelled(id, RideCancelled.Withdrawal.DELETED),
            new RideCancelled(id, RideCancelled.Withdrawal.UNPUBLISHED),
            RideUpdated.backOn(id, ride.getDateTime(), null))) {
      eventRepository.foldIntoUnfinished(event.dedupKey(), null);
    }
  }

  private static @Nullable NotificationEvent published(Publication publication) {
    return switch (publication) {
      case Ride ride -> new RidePublished(ride.getId());
      case Trip trip -> new TripPublished(trip.getId());
      case Post post -> new PostPublished(post.getId());
      default -> null;
    };
  }

  private static @Nullable NotificationEvent cancelled(Publication publication) {
    return switch (publication) {
      case Ride ride -> new RideCancelled(ride.getId());
      case Trip trip -> new TripCancelled(trip.getId());
      default -> null;
    };
  }
}
