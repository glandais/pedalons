package fr.pedalons.service.ride;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.repository.ride.RideGroupRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.service.security.DomainResolver;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The repair of {@code V147__ride_first_departure.sql} (docs/LEDGER_*.md API-343): an upcoming
 * ride's group stored after midnight on the ride's own date moves to the next day; nothing else does.
 * The index it creates is already there, from the entity.
 */
@QuarkusTest
class RideFirstDepartureMigrationTest extends AbstractResourceTest {

  private static final String MIGRATION = "/db/migration/V147__ride_first_departure.sql";
  private static final ZoneId PARIS = ZoneId.of("Europe/Paris");

  @Inject EntityManager em;
  @Inject DomainResolver domainResolver;
  @Inject RideRepository rideRepository;
  @Inject RideGroupRepository rideGroupRepository;

  private final LocalDate day = LocalDate.now(PARIS).plusDays(10);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
  }

  private static Instant at(LocalDate date, int hour, int minute) {
    return LocalDateTime.of(date.getYear(), date.getMonth(), date.getDayOfMonth(), hour, minute)
        .atZone(PARIS)
        .toInstant();
  }

  private void repair() throws IOException {
    String script;
    try (InputStream in = getClass().getResourceAsStream(MIGRATION)) {
      script = new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
    String statements =
        Arrays.stream(script.split("\n"))
            .filter(line -> !line.trim().startsWith("--"))
            .reduce("", (a, b) -> a + b + "\n");
    for (String statement : statements.split(";")) {
      if (!statement.isBlank() && !statement.trim().startsWith("create index")) {
        QuarkusTransaction.requiringNew()
            .run(() -> em.createNativeStatement(statement).executeUpdate());
      }
    }
  }

  private Ride ride(String slug, Instant dateTime) {
    Ride ride = dataService.createRide(team1, user1, slug, slug, dateTime);
    dataService.setEndDateTime(ride.getId(), dateTime.plusSeconds(7200));
    return ride;
  }

  private RideGroup group(Ride ride, Instant startAt) {
    RideGroup group = dataService.createRideGroup(user1, ride, "G");
    dataService.setRideGroupStart(group, startAt);
    return group;
  }

  private Instant startOf(RideGroup group) {
    return QuarkusTransaction.requiringNew()
        .call(() -> rideGroupRepository.findById(group.getId()).getStartAt());
  }

  private Instant endOf(Ride ride) {
    return QuarkusTransaction.requiringNew()
        .call(() -> rideRepository.findById(ride.getId()).getEndDateTime());
  }

  @Test
  void onlyAnUpcomingGroupAfterMidnight_movesToTheNextDay() throws IOException {
    Ride night = ride("nuit", at(day, 23, 0));
    RideGroup wrong = group(night, at(day, 0, 30));
    RideGroup right = group(night, at(day.plusDays(1), 0, 30));
    Ride evening = ride("soir", at(day, 19, 0));
    RideGroup morning = group(evening, at(day, 6, 30));
    LocalDate past = LocalDate.now(PARIS).minusDays(10);
    RideGroup gone = group(ride("passee", at(past, 23, 0)), at(past, 0, 30));

    repair();

    assertEquals(at(day.plusDays(1), 0, 30), startOf(wrong));
    assertEquals(at(day.plusDays(1), 0, 30), startOf(right));
    assertEquals(at(day, 6, 30), startOf(morning));
    assertEquals(at(past, 0, 30), startOf(gone));
    assertNull(endOf(night), "left to the backfill");
    assertNotNull(endOf(evening));
  }
}
