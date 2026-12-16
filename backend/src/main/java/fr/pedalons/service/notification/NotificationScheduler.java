package fr.pedalons.service.notification;

import fr.pedalons.common.Crons;
import fr.pedalons.enums.NotificationChannel;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import org.jboss.logging.Logger;

/** Drives stages 2 and 3 of the notification pipeline, their recovery and their housekeeping. */
@ApplicationScoped
public class NotificationScheduler {

  private static final Logger LOG = Logger.getLogger(NotificationScheduler.class);

  /**
   * How long a tick fans events out, then how long it sends on each channel. Budgets in time, not in
   * counts: a fixed 20 events per 15 s capped the pipeline at 80 events a minute, whatever the
   * machine — a burst (a big team, a busy thread) queued minutes behind. A backlog now drains as
   * fast as it can within the tick, and one stage still cannot starve the next, nor one slow channel
   * (an SMTP relay timing out) the others.
   */
  private static final Duration DISPATCH_BUDGET = Duration.ofSeconds(5);

  private static final Duration CHANNEL_BUDGET = Duration.ofSeconds(3);

  @Inject NotificationDispatchService dispatchService;
  @Inject NotificationDeliveryService deliveryService;
  @Inject NotificationRetentionService retentionService;
  @Inject NotificationDigestService digestService;
  @Inject TeamWebhookDeliveryService webhookDeliveryService;

  /**
   * {@code SKIP}: a slow tick never overlaps the next. The claims below are what make more than one
   * replica safe, as for the export queue.
   */
  @Scheduled(every = "15s", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    try {
      Instant deadline = Instant.now().plus(DISPATCH_BUDGET);
      while (Instant.now().isBefore(deadline) && dispatchService.dispatchOne()) {
        // drain
      }
    } catch (Exception e) {
      LOG.error("Notification dispatch tick failed", e);
    }
    for (NotificationChannel channel : NotificationChannel.values()) {
      if (channel == NotificationChannel.IN_APP) {
        continue; // the inbox row is the delivery
      }
      try {
        Instant deadline = Instant.now().plus(CHANNEL_BUDGET);
        while (Instant.now().isBefore(deadline) && deliveryService.sendDue(channel) > 0) {
          // drain, one batch at a time
        }
      } catch (Exception e) {
        LOG.errorf(e, "Notification delivery tick failed on %s", channel);
      }
    }
    try {
      webhookDeliveryService.sendDue();
    } catch (Exception e) {
      LOG.error("Team webhook delivery tick failed", e);
    }
    try {
      webhookDeliveryService.sendDueComments();
    } catch (Exception e) {
      LOG.error("Team comment webhook delivery tick failed", e);
    }
  }

  /**
   * Sends the daily digests that are due. Every quarter of an hour rather than once at 7:00: the
   * time is each recipient's own, so some digest falls due at every quarter somewhere.
   */
  @Scheduled(every = "15m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void digests() {
    try {
      int sent = digestService.sendDue();
      if (sent > 0) {
        LOG.infof("Notification digests: %d sent", sent);
      }
    } catch (Exception e) {
      LOG.error("Notification digest tick failed", e);
    }
  }

  /**
   * Picks up what a crash — a deploy mid-tick — left claimed. Every few minutes rather than nightly:
   * a cancellation stuck overnight would be dropped as past once recovered.
   */
  @Scheduled(every = "5m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void recoverStuck() {
    try {
      int events = dispatchService.recoverStuck();
      int deliveries = deliveryService.recoverStuck() + webhookDeliveryService.recoverStuck();
      if (events > 0 || deliveries > 0) {
        LOG.warnf(
            "Notification recovery: %d stuck event(s), %d stuck delivery(ies) requeued",
            events, deliveries);
      }
    } catch (Exception e) {
      LOG.error("Notification recovery failed", e);
    }
  }

  @Scheduled(cron = "0 15 4 * * ?", timeZone = Crons.ZONE)
  void housekeeping() {
    try {
      int purged = retentionService.purgeExpired();
      int reminders = retentionService.purgeExpiredReminders();
      LOG.infof(
          "Notification housekeeping: %d expired event(s), %d past reminder(s) purged",
          purged, reminders);
    } catch (Exception e) {
      LOG.error("Notification housekeeping failed", e);
    }
  }
}
