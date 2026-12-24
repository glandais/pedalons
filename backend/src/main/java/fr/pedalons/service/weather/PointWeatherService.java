package fr.pedalons.service.weather;

import fr.pedalons.dto.weather.response.DepartureWeatherDto;
import fr.pedalons.dto.weather.response.PointWeatherAnswer;
import fr.pedalons.dto.weather.response.PointWeatherDto;
import fr.pedalons.dto.weather.response.WeatherAttributionDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.WeatherStatus;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.weather.RideWeatherCalculator.CellSeries;
import fr.pedalons.service.weather.WeatherSource.CellForecast;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.ObjectMapper;

/**
 * The weather at a point and an instant, for the ride form (docs/LEDGER_*.md API-232): read from the
 * cache, the departure cell of the point ({@link CellKey#of(double, double)}), the one a published
 * ride leaving there reads too. A missing or stale cell is asked for ({@link
 * WeatherPlanner#requestPoint}) and the client reads again.
 *
 * <p>Not transactional on purpose: the planner opens its own transactions, and no cell row may stay
 * locked while the series are read.
 */
@ApplicationScoped
public class PointWeatherService {

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject WeatherSeriesLoader seriesLoader;
  @Inject WeatherPlanner planner;
  @Inject DepartureWeatherGuard guard;
  @Inject ObjectMapper objectMapper;

  /**
   * Organisers of the team and platform admins only: the answer carries no team data, but the form
   * it serves is theirs and each read may cost a demand.
   */
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.CREATE)
  public PointWeatherAnswer departure(String teamSlug, double lat, double lon, Instant at) {
    Instant now = Instant.now();
    PointWeather early = beforeRead(at, now);
    if (early != null) {
      return answer(early.departure(), early.availableFrom());
    }
    guard.admit(pedalonsContext.getDomainId(), pedalonsContext.getUser().getId());
    CellKey key = CellKey.of(lat, lon);
    CellForecast cell =
        seriesLoader.load(Set.of(key), at, at).getOrDefault(key, CellForecast.EMPTY);
    CellSeries series = cell.series(WeatherSource.covers(cell, at, at, now));
    DepartureWeather departure = RideWeatherCalculator.departure(series, at, now);
    if (needsDemand(departure.status())) {
      planner.requestPoint(key, at);
    }
    return answer(departure, null);
  }

  /**
   * What is known without reading the cache: a past instant is {@code OUT_OF_RANGE}, one beyond the
   * horizon {@code NOT_YET_AVAILABLE}; null when the cache must be read.
   */
  static @Nullable PointWeather beforeRead(Instant at, Instant now) {
    if (at.isBefore(now)) {
      return new PointWeather(DepartureWeather.of(WeatherStatus.OUT_OF_RANGE), null);
    }
    if (RideWeatherCalculator.isBeyondHorizon(at, now)) {
      return new PointWeather(
          DepartureWeather.of(WeatherStatus.NOT_YET_AVAILABLE),
          RideWeatherCalculator.availableFrom(at));
    }
    return null;
  }

  /** Whether the cell is to be asked for: nothing cached, or a forecast gone stale. */
  static boolean needsDemand(WeatherStatus status) {
    return status == WeatherStatus.UNAVAILABLE || status == WeatherStatus.STALE;
  }

  private PointWeatherAnswer answer(DepartureWeather departure, @Nullable Instant availableFrom) {
    PointWeatherDto body =
        new PointWeatherDto(
            availableFrom,
            DepartureWeatherDto.from(departure),
            new WeatherAttributionDto(
                OpenMeteoGateway.ATTRIBUTION_NAME, OpenMeteoGateway.ATTRIBUTION_URL));
    return new PointWeatherAnswer(
        body,
        departure.status() == WeatherStatus.UNAVAILABLE
            ? null
            : WeatherEtag.of(objectMapper, body));
  }
}
