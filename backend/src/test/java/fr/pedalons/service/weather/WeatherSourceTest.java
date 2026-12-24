package fr.pedalons.service.weather;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.repository.weather.WeatherHourRow;
import fr.pedalons.service.weather.RideWeatherCalculator.CellSeries;
import fr.pedalons.service.weather.WeatherSource.CellForecast;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** When Météo-France is read for a whole ride, and when ECMWF (docs/LEDGER_*.md API-344). */
class WeatherSourceTest {

  private static final Instant NOW = Instant.parse("2026-12-24T12:00:00Z");
  private static final Instant FROM = Instant.parse("2026-12-27T08:00:00Z");
  private static final Instant TO = Instant.parse("2026-12-27T12:00:00Z");

  private static final CellKey A = new CellKey(1, 1, null);
  private static final CellKey B = new CellKey(2, 2, null);

  private static CellSeries series(Instant first, Instant last, Instant... without) {
    List<WeatherHourRow> rows = new ArrayList<>();
    for (Instant t = first; !t.isAfter(last); t = t.plus(Duration.ofHours(1))) {
      if (!List.of(without).contains(t)) {
        rows.add(new WeatherHourRow(1, t, 10, 9, null, 0, 1, 10, 0, null, null, null));
      }
    }
    return CellSeries.of(NOW, rows);
  }

  private static CellForecast cell(Instant first, Instant last, Instant... without) {
    return new CellForecast(
        true,
        series(first.minus(Duration.ofHours(3)), last.plus(Duration.ofHours(3))),
        series(first, last, without));
  }

  private static boolean both(CellForecast a, CellForecast b) {
    return WeatherSource.meteofrance(Set.of(A, B), Map.of(A, a, B, b), FROM, TO, NOW);
  }

  @Test
  void allCellsCovering_shouldChooseMeteofrance_oneShortOfAnHourShouldNot() {
    assertTrue(both(cell(FROM, TO), cell(FROM, TO)));
    assertFalse(both(cell(FROM, TO), cell(FROM, TO.minus(Duration.ofHours(1)))));
  }

  @Test
  void aHoleOrAnUnsyncedCell_shouldChooseEcmwf() {
    assertFalse(both(cell(FROM, TO), cell(FROM, TO, FROM.plus(Duration.ofHours(2)))));
    CellForecast covering = cell(FROM, TO);
    assertFalse(both(covering, new CellForecast(false, covering.ecmwf(), covering.meteofrance())));
    assertFalse(WeatherSource.meteofrance(Set.of(), Map.of(), FROM, TO, NOW));
  }

  @Test
  void theBoundsAreThirtyMinutesAway_atMost() {
    Duration half = Duration.ofMinutes(30);
    // A zone with a half-hour offset: hours at :30 UTC.
    assertTrue(WeatherSource.covers(cell(FROM.plus(half), TO.minus(half)), FROM, TO, NOW));
    assertFalse(
        WeatherSource.covers(cell(FROM.plus(half), TO.minus(half)), FROM.minusSeconds(1), TO, NOW));
    assertFalse(
        WeatherSource.covers(cell(FROM.plus(half), TO.minus(half)), FROM, TO.plusSeconds(1), NOW));
  }

  @Test
  void aRideStartedThirtyHoursAgo_shouldNotNeedThePurgedHours() {
    Instant from = NOW.minus(Duration.ofHours(30));
    Instant to = NOW.plus(Duration.ofHours(2));

    assertTrue(WeatherSource.covers(cell(NOW.minus(Duration.ofHours(24)), to), from, to, NOW));
  }
}
