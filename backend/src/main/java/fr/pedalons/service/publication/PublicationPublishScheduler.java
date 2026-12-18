package fr.pedalons.service.publication;

import fr.pedalons.domain.common.Publication;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.enums.Status;
import fr.pedalons.repository.common.AllPublicationRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.notification.NotificationPublisher;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.List;
import org.jboss.logging.Logger;

/**
 * Scheduled job that auto-publishes publications (rides, posts, trips) when their publishAt time
 * has passed.
 */
@ApplicationScoped
public class PublicationPublishScheduler {

  private static final Logger LOG = Logger.getLogger(PublicationPublishScheduler.class);

  @Inject AllPublicationRepository publicationRepository;

  @Inject NotificationPublisher notificationPublisher;

  @Inject PublicationEndCalculator publicationEndCalculator;

  @Inject ContentChanges contentChanges;

  /**
   * Runs every minute to check for publications that should be auto-published. A publication is
   * auto-published if:
   *
   * <ul>
   *   <li>status is DRAFT
   *   <li>publishAt is not null
   *   <li>publishAt <= current time
   * </ul>
   *
   * <p>Each one is claimed with a conditional update rather than modified in memory: during a
   * rolling update two backends run this job at once, and the one that loses a row skips it instead
   * of failing its whole batch on the version check.
   */
  @Scheduled(every = "1m")
  @Transactional
  void autoPublishPublications() {
    List<Publication> publications = publicationRepository.findPublicationsToAutoPublish();
    Instant now = Instant.now();
    int published = 0;

    for (Publication publication : publications) {
      // Only Posts update dateTime to publishAt
      Instant dateTime =
          publication instanceof Post ? publication.getPublishAt() : publication.getDateTime();
      if (!publicationRepository.claimAutoPublish(publication, dateTime, now)) {
        continue;
      }
      publicationRepository.getEntityManager().refresh(publication);
      // A post's date moves to publishAt; a ride or a trip keeps its own, but its end is computed
      // again all the same — a draft an older backend wrote may have none (docs/LEDGER_*.md
      // API-85). Writes only when the value changes.
      publicationEndCalculator.refresh(publication);
      // The stages follow, as TripService.updateStatus makes them do: the calendar and its ICS
      // feeds
      // read a stage's own status (docs/LEDGER_*.md API-293).
      if (publication instanceof Trip trip) {
        for (TripStage stage : trip.getStages()) {
          stage.setStatus(Status.PUBLISHED);
        }
      }
      published++;
      // A ride or a trip published at its scheduled time plans its weather at once on the Illimitée
      // plan, like one published by hand (docs/LEDGER_*.md API-242); posts have none.
      if (publication instanceof Ride) {
        contentChanges.emit(ChangeType.RIDE, publication.getId(), ChangeNature.STATUS);
      } else if (publication instanceof Trip) {
        contentChanges.emit(ChangeType.TRIP, publication.getId(), ChangeNature.STATUS);
      }
      // Nobody pressed "publish": the author is the closest thing to an actor, and is spared
      // being told about their own publication.
      notificationPublisher.publicationStatusChanged(
          publication, Status.DRAFT, publication.getCreatedBy());
      LOG.infov(
          "Auto-published {0} {1} ''{2}'' for team {3}",
          publication.getClass().getSimpleName(),
          publication.getId(),
          publication.getName(),
          publication.getTeam().getId());
    }

    if (published > 0) {
      LOG.infov("Auto-published {0} publication(s)", published);
    }
  }
}
