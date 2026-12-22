package fr.pedalons.service.trip;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.trip.TripParticipationRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A join of a trip that overlaps another write to it (docs/LEDGER_*.md API-329). {@code joinTrip}
 * read the registration then persisted with no lock: the second of two simultaneous joins by the
 * same person hit {@code unique (trip_id, user_id)} and answered 500, and a join could be taken
 * while the trip was being cancelled.
 */
@QuarkusTest
class TripJoinRaceTest extends AbstractBaseTest {

  @Inject TripService tripService;
  @Inject TripParticipationRepository participationRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject TransactionRace race;

  private Domain domain;
  private Team team;
  private User admin;
  private User member;
  private Trip trip;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    team = dataService.createTeam(admin, "Test Team", "test-team", Visibility.PUBLIC);
    member = dataService.createUser("member@example.com", "Member");
    dataService.addUserToTeam(member, team, TeamRole.MEMBER);
    trip = dataService.createTrip(team, admin, "Ardèche", Instant.now().plus(1, ChronoUnit.DAYS));
  }

  @Test
  void twoJoinsByTheSamePersonAtTheSameInstant_giveOneRegistrationAndOneConflict() {
    ConflictException refused =
        assertThrows(
            ConflictException.class,
            () -> race.run(domain, member, this::join, member, this::join));

    assertEquals(ErrorCode.ALREADY_REGISTERED, refused.getErrorCode());
    assertEquals(1, registrations());
  }

  @Test
  void aJoinDuringTheCancellation_isRefused() {
    assertThrows(
        ForbiddenException.class,
        () ->
            race.run(
                domain,
                admin,
                () -> tripService.updateStatus(team.getSlug(), trip.getSlug(), Status.CANCELLED),
                member,
                this::join));

    assertEquals(0, registrations());
  }

  private void join() {
    tripService.joinTrip(team.getSlug(), trip.getSlug());
  }

  private long registrations() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            participationRepository.count(
                "user.id = ?1 and trip.id = ?2", member.getId(), trip.getId()));
  }
}
