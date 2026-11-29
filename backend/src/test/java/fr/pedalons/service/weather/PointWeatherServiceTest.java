package fr.pedalons.service.weather;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.enums.WeatherStatus;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class PointWeatherServiceTest {

  private static final Instant NOW = Instant.parse("2026-11-29T10:00:00Z");

  @Test
  void beforeRead_aPastInstant_isOutOfRange() {
    PointWeather w = PointWeatherService.beforeRead(NOW.minusSeconds(1), NOW);
    assertNotNull(w);
    assertEquals(WeatherStatus.OUT_OF_RANGE, w.departure().status());
    assertNull(w.availableFrom());
  }

  @Test
  void beforeRead_atTheSameInstant_readsTheCache() {
    assertNull(PointWeatherService.beforeRead(NOW, NOW));
  }

  @Test
  void beforeRead_sevenDaysExactly_readsTheCache() {
    assertNull(PointWeatherService.beforeRead(NOW.plus(Duration.ofDays(7)), NOW));
  }

  @Test
  void beforeRead_beyondSevenDays_isNotYetAvailable() {
    Instant at = NOW.plus(Duration.ofDays(7)).plusSeconds(1);
    PointWeather w = PointWeatherService.beforeRead(at, NOW);
    assertNotNull(w);
    assertEquals(WeatherStatus.NOT_YET_AVAILABLE, w.departure().status());
    assertEquals(at.minus(Duration.ofDays(7)), w.availableFrom());
  }

  @Test
  void needsDemand_onlyForUnavailableAndStale() {
    assertTrue(PointWeatherService.needsDemand(WeatherStatus.UNAVAILABLE));
    assertTrue(PointWeatherService.needsDemand(WeatherStatus.STALE));
    assertFalse(PointWeatherService.needsDemand(WeatherStatus.OK));
    assertFalse(PointWeatherService.needsDemand(WeatherStatus.OUT_OF_RANGE));
    assertFalse(PointWeatherService.needsDemand(WeatherStatus.NOT_YET_AVAILABLE));
  }
}
