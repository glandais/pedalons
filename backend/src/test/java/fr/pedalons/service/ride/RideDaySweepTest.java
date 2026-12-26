package fr.pedalons.service.ride;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import fr.pedalons.repository.ride.RideParticipationRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** One cleanup of the nightly sweep failing never keeps the other (docs/LEDGER_*.md API-348). */
@QuarkusTest
class RideDaySweepTest extends AbstractResourceTest {

  @InjectSpy RideGroupStoryRepository storyRepository;
  @InjectSpy RideParticipationRepository participationRepository;
  @Inject RideDaySweep sweep;
  @Inject EntityManager em;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    Instant old = Instant.now().minus(31, ChronoUnit.DAYS);
    Ride ride =
        dataService.createRide(
            team1, user1, "Sortie", "sortie", old, Visibility.PUBLIC, Status.PUBLISHED);
    RideGroup group = dataService.createRideGroup(user1, ride, "G", 0);
    dataService.setPresentAt(dataService.createParticipation(group, user2), old);
    dataService.createRideStory(group, user3, user3, "1", "Texte");
    // Deleted by a release that did not know the table: the text is the sweep's to delete.
    QuarkusTransaction.requiringNew()
        .run(() -> em.find(User.class, user3.getId()).setDeleted(true));
  }

  @Test
  void theTextsFailing_theTicksAreStillErased() {
    doThrow(new IllegalStateException("boom")).when(storyRepository).deleteOfDeletedAuthors();
    sweep.purge(Instant.now());
    assertEquals(0, ticks());
    assertEquals(1, stories());
  }

  @Test
  void theTicksFailing_theTextsAreStillDeleted() {
    doThrow(new IllegalStateException("boom"))
        .when(participationRepository)
        .erasePresence(any(), any());
    sweep.purge(Instant.now());
    assertEquals(1, ticks());
    assertEquals(0, stories());
  }

  private long ticks() {
    return count("select count(p) from RideParticipation p where p.presentAt is not null");
  }

  private long stories() {
    return count("select count(s) from RideGroupStory s");
  }

  private long count(String hql) {
    return QuarkusTransaction.requiringNew()
        .call(() -> em.createQuery(hql, Long.class).getSingleResult());
  }
}
