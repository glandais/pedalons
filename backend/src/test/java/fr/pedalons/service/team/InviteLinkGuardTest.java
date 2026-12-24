package fr.pedalons.service.team;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.dto.error.ErrorCode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class InviteLinkGuardTest {

  private Instant now = Instant.parse("2026-12-24T10:00:00Z");

  private final Clock clock =
      new Clock() {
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
      };

  private final InviteLinkGuard guard = InviteLinkGuard.of(3, 15, clock);

  private void fail(long domainId, String address, int times) {
    for (int i = 0; i < times; i++) {
      guard.recordFailure(domainId, address);
    }
  }

  @Test
  void refusesPastTheLimit_untilTheWindowSlides() {
    fail(1L, "a", 2);
    assertDoesNotThrow(() -> guard.requireAllowed(1L, "a"));
    fail(1L, "a", 1);

    var refusal = assertThrows(TooManyRequestsException.class, () -> guard.requireAllowed(1L, "a"));
    assertEquals(ErrorCode.TEAM_INVITE_LINK_RATE_LIMITED, refusal.getErrorCode());
    assertEquals(Duration.ofMinutes(15).toSeconds(), refusal.getRetryAfterSeconds());

    now = now.plus(Duration.ofMinutes(15));
    assertDoesNotThrow(() -> guard.requireAllowed(1L, "a"));
  }

  @Test
  void addressesAndSitesAreCountedApart() {
    fail(1L, "a", 3);

    assertDoesNotThrow(() -> guard.requireAllowed(1L, "b"));
    assertDoesNotThrow(() -> guard.requireAllowed(2L, "a"));
  }
}
