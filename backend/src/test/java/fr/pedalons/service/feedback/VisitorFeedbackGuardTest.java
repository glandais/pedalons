package fr.pedalons.service.feedback;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.dto.error.ErrorCode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class VisitorFeedbackGuardTest {

  /** A clock moved by hand. */
  private static final class Hand extends Clock {
    private Instant now = Instant.parse("2026-12-11T10:00:00Z");

    void advance(Duration d) {
      now = now.plus(d);
    }

    @Override
    public ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
      return this;
    }

    @Override
    public Instant instant() {
      return now;
    }
  }

  private final Hand clock = new Hand();
  private final VisitorFeedbackGuard guard = VisitorFeedbackGuard.of(3, 10, clock);

  @Test
  void threeReportsAnHour_thenRetryAfterTheOldestLeaves() {
    for (int i = 0; i < 3; i++) {
      guard.admitReport(1, "a");
      clock.advance(Duration.ofMinutes(10));
    }
    TooManyRequestsException refused =
        assertThrows(TooManyRequestsException.class, () -> guard.admitReport(1, "a"));
    assertEquals(ErrorCode.FEEDBACK_RATE_LIMITED, refused.getErrorCode());
    assertEquals(Duration.ofMinutes(30).toSeconds(), refused.getRetryAfterSeconds());

    clock.advance(Duration.ofMinutes(30));
    assertDoesNotThrow(() -> guard.admitReport(1, "a"));
    assertThrows(TooManyRequestsException.class, () -> guard.admitReport(1, "a"));
  }

  @Test
  void anotherAddressOrAnotherSite_isNotAffected() {
    for (int i = 0; i < 3; i++) {
      guard.admitReport(1, "a");
    }
    assertDoesNotThrow(() -> guard.admitReport(1, "b"));
    assertDoesNotThrow(() -> guard.admitReport(2, "a"));
  }

  @Test
  void errorsHaveTheirOwnWindow() {
    for (int i = 0; i < 10; i++) {
      assertTrue(guard.admitError(1, "a"));
    }
    assertFalse(guard.admitError(1, "a"));
    assertDoesNotThrow(() -> guard.admitReport(1, "a"));

    guard.clear();
    assertTrue(guard.admitError(1, "a"));
  }
}
