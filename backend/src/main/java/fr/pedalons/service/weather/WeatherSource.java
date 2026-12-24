package fr.pedalons.service.weather;

import fr.pedalons.service.weather.RideWeatherCalculator.CellSeries;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;

/**
 * Which model a ride, a stage, a preview or a point is read from (docs/LEDGER_*.md API-344):
 * Météo-France when it covers every cell over the whole window, else ECMWF for all of it — never a
 * mix, hour by hour or cell by cell. Pure functions. The list says the same thing in SQL ({@code
 * WeatherNeedRepository}): change both together.
 */
public final class WeatherSource {

  /** How far an end of the window may be from the nearest Météo-France hour. */
  static final Duration TOLERANCE = Duration.ofMinutes(30);

  /** The window starts no earlier than this before now: the purge keeps 24 h of hours. */
  static final Duration LOOKBACK = Duration.ofHours(23);

  private WeatherSource() {}

  /**
   * One cell in both models.
   *
   * @param synced the Météo-France rows are those of the stored forecast
   */
  public record CellForecast(boolean synced, CellSeries ecmwf, CellSeries meteofrance) {

    public static final CellForecast EMPTY =
        new CellForecast(false, CellSeries.EMPTY, CellSeries.EMPTY);

    public CellSeries series(boolean fromMeteofrance) {
      return fromMeteofrance ? meteofrance : ecmwf;
    }
  }

  /** Whether all of {@code keys} are covered over {@code [from, to]}; false for no key at all. */
  public static boolean meteofrance(
      Collection<CellKey> keys,
      Map<CellKey, CellForecast> cache,
      Instant from,
      Instant to,
      Instant now) {
    return !keys.isEmpty()
        && keys.stream()
            .allMatch(k -> covers(cache.getOrDefault(k, CellForecast.EMPTY), from, to, now));
  }

  static boolean covers(CellForecast cell, Instant from, Instant to, Instant now) {
    if (!cell.synced()) {
      return false;
    }
    Instant earliest = now.minus(LOOKBACK);
    Instant clamp = earliest.isBefore(to) ? earliest : to;
    Instant start = from.isAfter(clamp) ? from : clamp;
    Instant low = start.minus(TOLERANCE);
    Instant high = to.plus(TOLERANCE);
    if (low.isAfter(high)) {
      return false;
    }
    Instant first = null;
    Instant last = null;
    long count = 0;
    for (Instant hour : cell.meteofrance().hours().subMap(low, true, high, true).keySet()) {
      if (!cell.ecmwf().hours().containsKey(hour)) {
        continue;
      }
      first = first == null ? hour : first;
      last = hour;
      count++;
    }
    return first != null
        && !first.isAfter(start.plus(TOLERANCE))
        && !last.isBefore(to.minus(TOLERANCE))
        && Duration.between(first, last).toSeconds() == (count - 1) * 3600;
  }
}
