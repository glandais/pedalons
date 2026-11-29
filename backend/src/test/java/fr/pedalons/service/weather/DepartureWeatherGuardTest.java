package fr.pedalons.service.weather;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.dto.error.ErrorCode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class DepartureWeatherGuardTest {

  /** A clock moved by hand. */
  private static final class Hand extends Clock {
    private Instant now = Instant.parse("2026-11-29T10:00:00Z");

    void advance(Duration d) {
      now = now.plus(d);
    }

    @Override
    public java.time.ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(java.time.ZoneId zone) {
      return this;
    }

    @Override
    public Instant instant() {
      return now;
    }
  }

  private static DepartureWeatherGuard guard(Hand clock) {
    return DepartureWeatherGuard.of(60, 15, clock);
  }

  @Test
  void sixtyAreAdmitted_thenTheNextOneIsRefusedWithRetryAfter() {
    Hand clock = new Hand();
    DepartureWeatherGuard g = guard(clock);
    for (int i = 0; i < 60; i++) {
      g.admit(1, 10);
      clock.advance(Duration.ofSeconds(1));
    }
    // the first read was 60 s ago: 15 min - 60 s = 840 s left
    TooManyRequestsException e = assertThrows(TooManyRequestsException.class, () -> g.admit(1, 10));
    assertEquals(ErrorCode.DEPARTURE_WEATHER_RATE_LIMITED, e.getErrorCode());
    assertEquals(840, e.getRetryAfterSeconds());
  }

  @Test
  void theWindowSlides() {
    Hand clock = new Hand();
    DepartureWeatherGuard g = guard(clock);
    for (int i = 0; i < 60; i++) {
      g.admit(1, 10);
    }
    assertThrows(TooManyRequestsException.class, () -> g.admit(1, 10));
    clock.advance(Duration.ofMinutes(15));
    g.admit(1, 10);
  }

  @Test
  void usersAndDomainsAreIndependent() {
    Hand clock = new Hand();
    DepartureWeatherGuard g = guard(clock);
    for (int i = 0; i < 60; i++) {
      g.admit(1, 10);
    }
    g.admit(1, 11);
    g.admit(2, 10);
  }
}
