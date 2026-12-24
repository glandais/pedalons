package fr.pedalons.service.notification;

import fr.pedalons.common.Crons;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.ride.RideRepository.DueReminder;
import fr.pedalons.service.notification.event.RideReminder;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.jboss.logging.Logger;

/**
 * The first scheduled producer: reminds the registered riders of a ride the day before.
 *
 * <p>Every hour, the departures 20 to 24 hours from now, each rider by their group's. The window is
 * four ticks wide so a tick missed to a deploy loses nothing; the dedup key — the ride and the
 * departure — is what keeps the four from reminding four times, and what gives a group moved to
 * another time a reminder of its own. A group leaving less than 20 hours after its ride's creation
 * gets none: whoever joins it has just seen it.
 */
@ApplicationScoped
public class RideReminderScheduler {

  private static final Logger LOG = Logger.getLogger(RideReminderScheduler.class);

  static final Duration WINDOW_START = Duration.ofHours(20);
  static final Duration WINDOW_END = Duration.ofHours(24);

  @Inject RideRepository rideRepository;
  @Inject NotificationPublisher publisher;

  @Scheduled(
      cron = "0 7 * * * ?",
      timeZone = Crons.ZONE,
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void remind() {
    try {
      int queued = queueReminders(Instant.now());
      if (queued > 0) {
        LOG.infof("Ride reminders: %d departure(s) queued", queued);
      }
    } catch (Exception e) {
      LOG.error("Ride reminders failed", e);
    }
  }

  /**
   * Queues a reminder for every departure due one — a ride whose groups leave at different times has
   * one each (docs/LEDGER_*.md API-343). Returns how many departures were considered.
   */
  @Transactional
  public int queueReminders(Instant now) {
    List<DueReminder> due =
        rideRepository.findToRemind(now.plus(WINDOW_START), now.plus(WINDOW_END));
    for (DueReminder departure : due) {
      Ride ride = departure.ride();
      // No actor: nobody did anything, and the organiser registered to their own ride is reminded
      // like everyone else.
      publisher.publish(new RideReminder(ride.getId(), departure.startAt()), ride.getTeam(), null);
    }
    return due.size();
  }
}
