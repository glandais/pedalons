package fr.pedalons.service.ride;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.rides.request.RideStoryRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Two first writes of one group's after-ride text (docs/LEDGER_*.md API-347): the group's advisory
 * lock serialises them, so one passes and the other is told of the conflict.
 */
@QuarkusTest
class RideStoryRaceTest extends AbstractBaseTest {

  @Inject RideStoryService storyService;
  @Inject EntityManager em;
  @Inject RideGroupStoryRepository storyRepository;
  @Inject TransactionRace race;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;

  private Domain domain;
  private User admin;
  private Team team;
  private RideGroup group;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    team = dataService.createTeam(admin, "Test Team", "test-team", Visibility.PUBLIC);
    Ride ride =
        dataService.createRide(
            team,
            admin,
            "Sortie",
            "sortie",
            Instant.now().minus(1, ChronoUnit.DAYS),
            Visibility.PUBLIC,
            Status.PUBLISHED);
    group = dataService.createRideGroup(admin, ride, "G1", 0);
  }

  @Test
  void twoFirstWrites_letOneThrough() {
    PedalonsException refusal =
        assertThrows(
            PedalonsException.class,
            () -> race.run(domain, admin, () -> save("Premier"), admin, () -> save("Second")));

    assertEquals(ErrorCode.RIDE_STORY_CONFLICT, refusal.getErrorCode());
    assertEquals(
        "Premier",
        QuarkusTransaction.requiringNew()
            .call(() -> storyRepository.listAll().getFirst().getText()));
  }

  @Test
  void aSaveWaitsForTheGroupBeingRemoved_andFindsNothing() {
    assertThrows(
        NotFoundException.class,
        () ->
            race.run(
                domain,
                admin,
                () ->
                    em.createQuery("delete from RideGroup g where g.id = :id")
                        .setParameter("id", group.getId())
                        .executeUpdate(),
                admin,
                () -> save("Trop tard")));
  }

  private void save(String text) {
    storyService.save(
        team.getSlug(), "sortie", group.getId(), new RideStoryRequest(null, text, null));
  }
}
