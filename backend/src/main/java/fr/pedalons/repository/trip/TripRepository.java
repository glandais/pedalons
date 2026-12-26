package fr.pedalons.repository.trip;

import fr.pedalons.domain.trip.Trip;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamEntityType;
import fr.pedalons.repository.common.TeamEntityQueryBasic;
import fr.pedalons.repository.common.TeamEntityRepository;
import fr.pedalons.repository.query.PedalonsQuery;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class TripRepository implements TeamEntityRepository<Trip, TeamEntityQueryBasic> {

  /**
   * What {@link #findStagelessForWeather(Instant, Instant)} keeps: ?1 published, ?2 from, ?3 to.
   */
  private static final String WEATHER_WINDOW =
      "t.status = ?1 and t.deleted = false and t.team.deleted = false"
          + " and t.team.enableTrips = true and t.team.enableRoutes = true"
          + " and t.team.domain.active = true and t.team.domain.deleted = false"
          + " and coalesce(t.endDateTime, t.dateTime) >= ?2 and t.dateTime <= ?3"
          + " and not exists (select 1 from TripStage s where s.trip = t and s.deleted = false)";

  @Override
  public TeamEntityType getEntityType() {
    return TeamEntityType.TRIP;
  }

  @Override
  public EntityType getAllEntityType() {
    return EntityType.TRIP;
  }

  /**
   * Locks the trip row ({@code SELECT … FOR UPDATE}) until the end of the transaction, and reloads
   * it. Taken by {@code TripService.joinTrip} before its checks: of two joins by the same person at
   * the same instant, the second sees the first's participation and answers {@code
   * ALREADY_REGISTERED} instead of failing on {@code unique (trip_id, user_id)}, and a join sees a
   * cancellation committed since the trip was read (docs/LEDGER_*.md API-329). A refresh rather than
   * {@code lock()}, as {@code RideRepository.lockForJoin}: an organiser's edit committed meanwhile
   * would fail a plain lock's version check.
   */
  public void lockForJoin(Trip trip) {
    getEntityManager().refresh(trip, LockModeType.PESSIMISTIC_WRITE);
  }

  @Override
  public TeamEntityQueryBasic getQuerySlug(
      Long domainId,
      Long teamId,
      @Nullable Long userId,
      String slug,
      boolean includeDeleted,
      boolean platformAdmin) {
    return TeamEntityQueryBasic.builder()
        .domainId(domainId)
        .teamIds(Set.of(teamId))
        .userId(userId)
        .slug(slug)
        .includeDeleted(includeDeleted)
        .platformAdmin(platformAdmin)
        .build();
  }

  @Override
  public TeamEntityQueryBasic getQueryId(
      Long domainId,
      Long teamId,
      @Nullable Long userId,
      Long id,
      boolean includeDeleted,
      boolean platformAdmin) {
    return TeamEntityQueryBasic.builder()
        .domainId(domainId)
        .teamIds(Set.of(teamId))
        .userId(userId)
        .id(id)
        .includeDeleted(includeDeleted)
        .platformAdmin(platformAdmin)
        .build();
  }

  /**
   * Find the trips that reference a route, either directly ({@code trip.route}) or through one of
   * their stages ({@code stage.route}). The {@code query} carries the domain/visibility filters, so
   * only trips the caller may see are returned. Each trip yields at most one row, so the result is
   * already deduplicated.
   */
  public List<Trip> findByRouteId(TeamEntityQueryBasic query, Long routeId) {
    QueryShape shape = new QueryShape("te", getEntityType().getTypeName() + " te", true);
    PedalonsQuery pedalonsQuery = getPedalonsQuery(query, true, shape);
    pedalonsQuery.and(
        "(te.route.id = :routeId OR EXISTS "
            + "(select 1 from TripStage s "
            + "where s.trip = te and s.deleted = false and s.route.id = :routeId))",
        Map.of("routeId", routeId));
    return findAll(pedalonsQuery);
  }

  /**
   * The weather planner's trips without any live stage — each is one leg, its own route at its own
   * time: published live trips leaving within {@code [from, to]} or under way at {@code from},
   * across all domains (the weather cache is global). Not over rather than leaving after, as
   * {@code TripStageRepository#findForWeather} (docs/LEDGER_*.md API-170), and only for a team whose
   * trips and routes are on (docs/LEDGER_*.md API-313).
   */
  public List<Trip> findStagelessForWeather(Instant from, Instant to) {
    return list("from Trip t where " + WEATHER_WINDOW, Status.PUBLISHED, from, to);
  }

  /** The ids of {@link #findStagelessForWeather(Instant, Instant)}, ascending: no trip is loaded. */
  public List<Long> findStagelessIdsForWeather(Instant from, Instant to) {
    return getEntityManager()
        .createQuery(
            "select t.id from Trip t where " + WEATHER_WINDOW + " order by t.id", Long.class)
        .setParameter(1, Status.PUBLISHED)
        .setParameter(2, from)
        .setParameter(3, to)
        .getResultList();
  }

  /**
   * {@link #findStagelessForWeather(Instant, Instant)} among some trips, by ascending id: one that
   * got a stage or left the window since its id was read is left out (docs/LEDGER_*.md API-315).
   */
  public List<Trip> findStagelessForWeather(List<Long> tripIds, Instant from, Instant to) {
    return list(
        "from Trip t where " + WEATHER_WINDOW + " and t.id in ?4 order by t.id",
        Status.PUBLISHED,
        from,
        to,
        tripIds);
  }

  /**
   * {@link #findStagelessForWeather(Instant, Instant)} for one trip: empty when it has a live
   * stage, is not published or live, or is outside the window (docs/LEDGER_*.md API-240).
   */
  public List<Trip> findStagelessForWeather(long tripId, Instant from, Instant to) {
    return list(
        "from Trip t where " + WEATHER_WINDOW + " and t.id = ?4",
        Status.PUBLISHED,
        from,
        to,
        tripId);
  }
}
