package fr.pedalons.service.ride;

import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.rides.request.RollCallMark;
import fr.pedalons.dto.rides.request.RollCallRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A tick while a ride update removes the group (docs/LEDGER_*.md API-348): it waits, then finds
 * nothing, without a deadlock nor a 500.
 */
@QuarkusTest
class RollCallRaceTest extends AbstractBaseTest {

  @Inject RollCallService rollCallService;
  @Inject EntityManager em;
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
    dataService.setTeamRollCall(team, true);
    Ride ride =
        dataService.createRide(
            team,
            admin,
            "Sortie",
            "sortie",
            Instant.now().plus(1, ChronoUnit.HOURS),
            Visibility.PUBLIC,
            Status.PUBLISHED);
    group = dataService.createRideGroup(admin, ride, "G1", 0);
    dataService.createParticipation(group, admin);
  }

  @Test
  void aTickWaitsForTheGroupBeingRemoved_andFindsNothing() {
    assertThrows(
        NotFoundException.class,
        () ->
            race.run(
                domain,
                admin,
                () -> {
                  // The order of a ride update: the registrations, then the group.
                  em.createQuery("delete from RideParticipation p where p.rideGroup.id = :id")
                      .setParameter("id", group.getId())
                      .executeUpdate();
                  em.createQuery("delete from RideGroup g where g.id = :id")
                      .setParameter("id", group.getId())
                      .executeUpdate();
                },
                admin,
                () ->
                    rollCallService.mark(
                        team.getSlug(),
                        "sortie",
                        group.getId(),
                        new RollCallRequest(
                            List.of(new RollCallMark(TsidUtils.toString(admin.getId()), true))))));
  }
}
