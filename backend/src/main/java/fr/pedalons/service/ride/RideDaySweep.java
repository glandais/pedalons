package fr.pedalons.service.ride;

import fr.pedalons.common.Crons;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import fr.pedalons.repository.ride.RideParticipationRepository;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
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
    try {
      purge(Instant.now());
    } catch (Exception e) {
      LOG.error("Ride day sweep failed", e);
    }
  }

  /** Public for the tests, which run with the scheduler off. */
  @Transactional
  public void purge(Instant now) {
    long stories = storyRepository.deleteOfDeletedAuthors();
    if (stories > 0) {
      LOG.infof("Ride day sweep: %d text(s) of deleted accounts deleted", stories);
    }
    int ticks =
        participationRepository.erasePresence(
            now.minus(rollCallService.retention()), rollCallService.opensBefore());
    if (ticks > 0) {
      LOG.infof("Ride day sweep: %d roll-call tick(s) erased", ticks);
    }
  }
}
