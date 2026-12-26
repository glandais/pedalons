package fr.pedalons.service.ride;

import fr.pedalons.common.Crons;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import org.jboss.logging.Logger;

/**
 * Nightly sweep of what a ride's day leaves behind (docs/LEDGER_*.md API-347): the texts of an
 * account erased by a release that did not know them (rolling deploy, rollback). Idempotent: two
 * backends of a rolling deploy may both run it.
 */
@ApplicationScoped
public class RideDaySweep {

  private static final Logger LOG = Logger.getLogger(RideDaySweep.class);

  @Inject RideGroupStoryRepository storyRepository;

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
  }
}
