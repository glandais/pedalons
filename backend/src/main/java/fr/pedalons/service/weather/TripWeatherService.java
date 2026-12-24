package fr.pedalons.service.weather;

import fr.pedalons.domain.trip.Trip;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.WeatherStatus;
import fr.pedalons.repository.weather.WeatherNeedRepository;
import fr.pedalons.service.weather.RideWeatherCalculator.CellSeries;
import fr.pedalons.service.weather.RideWeatherCalculator.LegInput;
import fr.pedalons.service.weather.TripWeatherPlans.StagePlan;
import fr.pedalons.service.weather.WeatherSource.CellForecast;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * A trip's weather, stage by stage, read from the cache only — the trip counterpart of {@link
 * RideWeatherService}, under the same rules: <b>never calls the provider and never writes</b>, takes
 * a {@link Trip} the caller has already been allowed to read, returns no coordinate.
 *
 * <p>Each stage has its own state: a stage whose day is over (the local day of its stored end,
 * docs/LEDGER_*.md API-170 and API-183) is {@code OUT_OF_RANGE}, one beyond the
 * seven-day horizon {@code NOT_YET_AVAILABLE}, one without a route {@code NO_LOCATION}. Its query
 * count does not depend on the number of stages: the track ids (one), the cells (one), their hours
 * over the window of the stages within range (one), the stages whose card reads Météo-France (one)
 * — plus, on a cold route-sample cache only, the tracks of each route not cached yet.
 *
 * <p>One model per stage (docs/LEDGER_*.md API-344, {@link WeatherSource}).
 */
@ApplicationScoped
public class TripWeatherService {

  @Inject TripWeatherPlans plans;
  @Inject WeatherSeriesLoader seriesLoader;
  @Inject WeatherNeedRepository needRepository;

  public TripWeather forTrip(Trip trip) {
    return forTrip(trip, Instant.now());
  }

  TripWeather forTrip(Trip trip, Instant now) {
    // A draft or a cancelled trip has no weather block; a finished one falls out below, every
    // stage being over.
    if (trip.getStatus() != Status.PUBLISHED) {
      return TripWeather.of(WeatherStatus.OUT_OF_RANGE);
    }
    List<StagePlan> stagePlans = plans.plan(trip);

    // The cells of the stages within range, and the window that covers them all.
    Set<CellKey> keys = new LinkedHashSet<>();
    Instant from = null;
    Instant to = null;
    // Per stage in range, its owner id and cells.
    Map<Long, Set<CellKey>> owners = new HashMap<>();
    for (StagePlan plan : stagePlans) {
      LegInput leg = plan.leg();
      if (isGone(plan, now)
          || leg.samples() == null
          || RideWeatherCalculator.isBeyondHorizon(leg.start(), now)) {
        continue;
      }
      Set<CellKey> stageKeys = new HashSet<>();
      for (RouteSamples.Sample sample : leg.samples().samples()) {
        stageKeys.add(sample.cell());
      }
      keys.addAll(stageKeys);
      owners.put(owner(trip, plan), stageKeys);
      from = from == null || leg.start().isBefore(from) ? leg.start() : from;
      to = to == null || leg.arrival().isAfter(to) ? leg.arrival() : to;
    }
    Map<CellKey, CellForecast> cache = from == null ? Map.of() : seriesLoader.load(keys, from, to);
    Set<Long> covered = needRepository.findCovered(owners.keySet(), now);

    List<TripWeather.StageLeg> stages = new ArrayList<>(stagePlans.size());
    List<WeatherLeg> upcoming = new ArrayList<>(stagePlans.size());
    for (StagePlan plan : stagePlans) {
      LegInput leg = plan.leg();
      Long owner = owner(trip, plan);
      Set<CellKey> stageKeys = owners.get(owner);
      boolean meteofrance =
          stageKeys != null
              && covered.contains(owner)
              && WeatherSource.meteofrance(stageKeys, cache, leg.start(), leg.arrival(), now);
      Function<CellKey, CellSeries> series =
          key -> cache.getOrDefault(key, CellForecast.EMPTY).series(meteofrance);
      WeatherLeg weather;
      if (isGone(plan, now)) {
        weather = gone(leg);
      } else {
        weather = RideWeatherCalculator.leg(leg, series, now);
        upcoming.add(weather);
      }
      stages.add(new TripWeather.StageLeg(plan.stageId(), weather, departure(plan, series, now)));
    }
    return RideWeatherCalculator.trip(stages, upcoming);
  }

  /** The id the stage's weather need is stored under. */
  private static Long owner(Trip trip, StagePlan plan) {
    Long stageId = plan.stageId();
    return stageId == null ? trip.getId() : stageId;
  }

  /**
   * The weather when the stage leaves, read at its first forecast point — the cell the stage's leg
   * already reads, so no other cell is fetched for it (a ride reads its meeting point instead, with
   * no elevation band). Gives the stage the same departure temperature and daylight as a ride group.
   */
  static DepartureWeather departure(
      StagePlan plan, Function<CellKey, CellSeries> series, Instant now) {
    LegInput leg = plan.leg();
    if (isGone(plan, now)) {
      return DepartureWeather.of(WeatherStatus.OUT_OF_RANGE);
    }
    if (leg.samples() == null || leg.samples().samples().isEmpty()) {
      return DepartureWeather.of(WeatherStatus.NO_LOCATION);
    }
    if (RideWeatherCalculator.isBeyondHorizon(leg.start(), now)) {
      return DepartureWeather.of(WeatherStatus.NOT_YET_AVAILABLE);
    }
    CellKey first = leg.samples().samples().getFirst().cell();
    return RideWeatherCalculator.departure(series.apply(first), leg.start(), now);
  }

  /**
   * A stage whose day is over: its forecast is no longer shown, as for a ride. One under way still
   * shows it (docs/LEDGER_*.md API-170), and so does one past its estimated arrival, to the end of
   * that local day ({@link StagePlan#end}, docs/LEDGER_*.md API-183).
   */
  static boolean isGone(StagePlan plan, Instant now) {
    return !now.isBefore(plan.end());
  }

  private static WeatherLeg gone(LegInput leg) {
    return new WeatherLeg(
        null,
        WeatherStatus.OUT_OF_RANGE,
        null,
        leg.start(),
        leg.speed().kmh(),
        leg.speed().isDefault(),
        RideWeatherCalculator.round0(leg.distance()),
        leg.arrival(),
        null,
        List.of(),
        List.of(),
        WindExposure.NONE,
        null,
        null,
        null);
  }
}
