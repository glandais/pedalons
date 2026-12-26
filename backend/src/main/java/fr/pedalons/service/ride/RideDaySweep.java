package fr.pedalons.service.ride;

import fr.pedalons.common.Crons;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import fr.pedalons.repository.ride.RideParticipationRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.function.LongSupplier;
import org.jboss.logging.Logger;

/**
 * Nightly sweep of what a ride's day leaves behind (docs/LEDGER_*.md API-347): the texts of an
 * account erased by a release that did not know them (rolling deploy, rollback), and the roll-call
 * ticks past their 30 days, older than their group's new date or of a deleted account
 * (docs/LEDGER_*.md API-348). Idempotent: two backends of a rolling deploy may both run it.
 */
@ApplicationScoped
public class RideDaySweep {

  private static final Logger LOG = Logger.getLogger(RideDaySweep.class);

  @Inject RideGroupStoryRepository storyRepository;
  @Inject RideParticipationRepository participationRepository;
  @Inject RollCallService rollCallService;

  @Scheduled(cron = "0 50 3 * * ?", timeZone = Crons.ZONE)
  void nightly() {
    purge(Instant.now());
  }

  /**
   * Each cleanup in its own transaction, so that one failing never keeps the other from being done.
   * Public for the tests, which run with the scheduler off.
   */
  public void purge(Instant now) {
    step("%d text(s) of deleted accounts deleted", () -> storyRepository.deleteOfDeletedAuthors());
    step(
        "%d roll-call tick(s) erased",
        () ->
            participationRepository.erasePresence(
                now.minus(rollCallService.retention()), rollCallService.opensBefore()));
  }

  private static void step(String done, LongSupplier cleanup) {
    try {
      long count = QuarkusTransaction.requiringNew().call(cleanup::getAsLong);
      if (count > 0) {
        LOG.infof("Ride day sweep: " + done, count);
      }
    } catch (Exception e) {
      LOG.error("Ride day sweep failed", e);
    }
  }
}
