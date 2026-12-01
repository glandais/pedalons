package fr.pedalons.service.publication;

import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.weather.WeatherDemandWake;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-242: a ride published at its scheduled time plans its weather at once on the
 * Illimitée plan, like one published by hand.
 */
@QuarkusTest
class ContentChangeAutoPublishTest extends AbstractBaseTest {

  @Inject PublicationPublishScheduler publishScheduler;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;

  @InjectSpy WeatherDemandWake demandWake;

  private Team team;
  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    user = dataService.createUser("test@example.com", "Test User");
    team = dataService.createTeam(user, "Test Team", "test-team", Visibility.PUBLIC);
  }

  private Ride scheduledRide() {
    return dataService.createRide(
        team,
        user,
        "Programmée",
        "programmee",
        Instant.now().plus(Duration.ofDays(1)),
        Visibility.PUBLIC,
        Status.DRAFT,
        Instant.now().minusSeconds(3600));
  }

  @Test
  void autoPublish_ofARideOfAnUnlockedTeam_plansItsWeather() {
    dataService.setTeamTier(team, TeamTier.UNLOCKED);
    Ride ride = scheduledRide();

    publishScheduler.autoPublishPublications();

    verify(demandWake).rideAfterCommit(ride.getId());
  }

  @Test
  void autoPublish_ofARideOfAFreeTeam_plansNothing() {
    scheduledRide();

    publishScheduler.autoPublishPublications();

    verify(demandWake, never()).rideAfterCommit(anyLong());
  }
}
