package fr.pedalons.service.common;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.Status;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

/** The limits of the rule (docs/LEDGER_*.md WEB-349). */
class PublishAtRuleTest {

  private static final ZoneId PARIS = ZoneId.of("Europe/Paris");
  private static final ZoneId TOKYO = ZoneId.of("Asia/Tokyo");
  private static final Instant NOW = Instant.parse("2030-06-01T10:00:00Z");

  private static EventDateTime wall(Instant instant, ZoneId zone) {
    return EventDateTime.local(instant.atZone(zone).toLocalDateTime());
  }

  private static void check(
      Status status, EventDateTime requested, Instant previous, ZoneId previousZone) {
    PublishAtRule.check(status, requested, PARIS, previous, previousZone, NOW);
  }

  @Test
  void aFutureDateIsAccepted() {
    assertDoesNotThrow(() -> check(Status.DRAFT, wall(NOW.plusSeconds(3600), PARIS), null, null));
  }

  @Test
  void justInsideTheToleranceIsAccepted() {
    Instant limit = NOW.minusSeconds(5 * 60);
    assertDoesNotThrow(() -> check(Status.DRAFT, wall(limit, PARIS), null, null));
    assertDoesNotThrow(() -> check(Status.DRAFT, wall(limit.plusSeconds(1), PARIS), null, null));
  }

  @Test
  void justOutsideTheToleranceIsRefused() {
    BadRequestException e =
        assertThrows(
            BadRequestException.class,
            () -> check(Status.DRAFT, wall(NOW.minusSeconds(5 * 60 + 1), PARIS), null, null));
    assertEquals(ErrorCode.PUBLISH_AT_IN_PAST.name(), e.getMessage());
  }

  @Test
  void anOldDateIsRefusedOnCreation() {
    assertThrows(
        BadRequestException.class,
        () -> check(Status.DRAFT, wall(NOW.minusSeconds(86400), PARIS), null, null));
  }

  @Test
  void aNullDateAndAnotherStatusAreNotConcerned() {
    assertDoesNotThrow(() -> check(Status.DRAFT, null, null, null));
    assertDoesNotThrow(
        () -> check(Status.PUBLISHED, wall(NOW.minusSeconds(86400), PARIS), null, null));
  }

  @Test
  void anUnchangedOldDateIsAccepted_toTheMinute() {
    Instant old = Instant.parse("2030-05-20T08:00:30Z");
    assertDoesNotThrow(() -> check(Status.DRAFT, wall(old, PARIS), old, PARIS));
    // Seconds are not part of what a person sees.
    assertDoesNotThrow(() -> check(Status.DRAFT, wall(old.plusSeconds(20), PARIS), old, PARIS));
    // A minute further is another date.
    assertThrows(
        BadRequestException.class,
        () -> check(Status.DRAFT, wall(old.plusSeconds(60), PARIS), old, PARIS));
  }

  @Test
  void theSameWallTimeIsAcceptedWhenTheZoneChanged() {
    // Stored in Tokyo; the save moves the entity to Paris and the wall time is still the same.
    Instant old = Instant.parse("2030-05-20T08:00:00Z");
    EventDateTime sameWallTime = wall(old, TOKYO);
    assertEquals(LocalDateTime.parse("2030-05-20T17:00:00"), sameWallTime.wallTime());
    assertDoesNotThrow(() -> check(Status.DRAFT, sameWallTime, old, TOKYO));
    // Without the previous zone it is another instant, long past.
    assertThrows(BadRequestException.class, () -> check(Status.DRAFT, sameWallTime, old, null));
    assertThrows(
        BadRequestException.class,
        () -> check(Status.DRAFT, wall(old.minusSeconds(3600), PARIS), old, TOKYO));
  }

  // ==================== A programme's relative publication (WEB-410) ====================

  private static Instant at(String local, ZoneId zone) {
    return LocalDateTime.parse(local).atZone(zone).toInstant();
  }

  private static Instant daysBefore(
      String ride, ZoneId zone, int days, String time, String firstStart, Instant now) {
    return PublishAtRule.daysBefore(
        at(ride, zone), zone, days, LocalTime.parse(time), at(firstStart, zone), now);
  }

  @Test
  void daysBefore_countsCalendarDaysAtTheWallTime() {
    assertEquals(
        at("2030-06-11T18:00:00", PARIS),
        daysBefore("2030-06-16T08:00:00", PARIS, 5, "18:00", "2030-06-16T08:00:00", NOW));
  }

  @Test
  void daysBefore_keepsTheHourAcrossAChangeOfTime() {
    // Clocks move on 31 March and 27 October 2030.
    assertEquals(
        Instant.parse("2030-03-26T17:00:00Z"),
        daysBefore(
            "2030-03-31T08:00:00",
            PARIS,
            5,
            "18:00",
            "2030-03-31T08:00:00",
            Instant.parse("2030-03-01T00:00:00Z")));
    assertEquals(
        Instant.parse("2030-10-22T16:00:00Z"),
        daysBefore("2030-10-27T08:00:00", PARIS, 5, "18:00", "2030-10-27T08:00:00", NOW));
  }

  @Test
  void daysBefore_hasNoTolerance() {
    String ride = "2030-06-16T08:00:00";
    Instant planned = at("2030-06-11T18:00:00", PARIS);
    assertNull(daysBefore(ride, PARIS, 5, "18:00", ride, planned.plusSeconds(60)));
    assertNull(daysBefore(ride, PARIS, 5, "18:00", ride, planned));
    assertEquals(planned, daysBefore(ride, PARIS, 5, "18:00", ride, planned.minusSeconds(1)));
  }

  @Test
  void daysBefore_isBeforeTheDeparture() {
    String morning = "2030-06-16T08:00:00";
    String evening = "2030-06-16T18:30:00";
    assertNull(daysBefore(morning, PARIS, 0, "20:00", morning, NOW));
    assertEquals(
        at("2030-06-16T12:00:00", PARIS), daysBefore(evening, PARIS, 0, "12:00", evening, NOW));
    assertNull(daysBefore(evening, PARIS, 0, "18:30", evening, NOW));
    // The first departure counts, not the ride's time.
    assertNull(daysBefore(morning, PARIS, 0, "07:45", "2030-06-16T07:30:00", NOW));
  }

  @Test
  void daysBefore_countsFromTheRidesDate_notFromAGroupLeavingTheNextDay() {
    assertEquals(
        at("2030-06-15T18:00:00", PARIS),
        daysBefore("2030-06-16T23:00:00", PARIS, 1, "18:00", "2030-06-17T00:30:00", NOW));
  }

  @Test
  void daysBefore_readsTheRidesZone() {
    assertEquals(
        Instant.parse("2030-06-11T09:00:00Z"),
        daysBefore("2030-06-16T08:00:00", TOKYO, 5, "18:00", "2030-06-16T08:00:00", NOW));
  }
}
