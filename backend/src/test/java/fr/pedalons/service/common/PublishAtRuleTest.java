package fr.pedalons.service.common;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.Status;
import java.time.Instant;
import java.time.LocalDateTime;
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
}
