package fr.pedalons.repository.trip;

import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.enums.Status;
import fr.pedalons.repository.common.BaseRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class TripStageRepository implements BaseRepository<TripStage> {

  /** What {@link #findForWeather(Instant, Instant)} keeps: ?1 published, ?2 from, ?3 to. */
  private static final String WEATHER_WINDOW =
      "s.deleted = false and s.team.deleted = false"
          + " and s.trip.deleted = false and s.trip.status = ?1"
          + " and s.team.enableTrips = true and s.team.enableRoutes = true"
          + " and s.team.domain.active = true and s.team.domain.deleted = false"
          + " and coalesce(s.endDateTime, s.dateTime) >= ?2 and s.dateTime <= ?3";

  public Optional<TripStage> findByIdAndTrip(Long stageId, Long tripId) {
    return find("id = ?1 and trip.id = ?2 and deleted = false", stageId, tripId)
        .firstResultOptional();
  }

  public Optional<TripStage> findBySlugAndTeam(String slug, Long teamId) {
    return find("slug = ?1 and team.id = ?2 and deleted = false", slug, teamId)
        .firstResultOptional();
  }

  /** Trip stages a user created, for the GDPR data export. */
  public List<TripStage> findByCreator(Long domainId, Long userId) {
    return list("createdBy.id = ?2 and team.domain.id = ?1 order by createdAt", domainId, userId);
  }

  /**
   * The weather planner's stages: live stages of published live trips, leaving within {@code [from,
   * to]} or under way at {@code from}, of a team whose trips and routes are on (the trip answers
   * 404 otherwise, docs/LEDGER_*.md API-313), across all domains in service (the weather cache is global), in
   * trip then stage order.
   *
   * <p>Not over by {@code from} rather than leaving after it: a stage under way keeps its forecast to
   * its end (docs/LEDGER_*.md API-170), so its cells — a later group's included — stay fresh. The
   * end is the stored one; a row an older backend left without it counts until its departure only.
   */
  public List<TripStage> findForWeather(Instant from, Instant to) {
    return list(
        "from TripStage s where " + WEATHER_WINDOW + " order by s.trip.id, s.sortOrder, s.id",
        Status.PUBLISHED,
        from,
        to);
  }

  /** The ids of {@link #findForWeather(Instant, Instant)}, ascending: no stage is loaded. */
  public List<Long> findIdsForWeather(Instant from, Instant to) {
    return getEntityManager()
        .createQuery(
            "select s.id from TripStage s where " + WEATHER_WINDOW + " order by s.id", Long.class)
        .setParameter(1, Status.PUBLISHED)
        .setParameter(2, from)
        .setParameter(3, to)
        .getResultList();
  }

  /**
   * {@link #findForWeather(Instant, Instant)} among some stages, by ascending id: one that left the
   * window since its id was read is left out (docs/LEDGER_*.md API-315).
   */
  public List<TripStage> findForWeather(List<Long> stageIds, Instant from, Instant to) {
    return list(
        "from TripStage s where " + WEATHER_WINDOW + " and s.id in ?4 order by s.id",
        Status.PUBLISHED,
        from,
        to,
        stageIds);
  }

  /**
   * {@link #findForWeather(Instant, Instant)} for the stages of one trip (docs/LEDGER_*.md
   * API-240).
   */
  public List<TripStage> findForWeather(long tripId, Instant from, Instant to) {
    return list(
        "from TripStage s where "
            + WEATHER_WINDOW
            + " and s.trip.id = ?4 order by s.sortOrder, s.id",
        Status.PUBLISHED,
        from,
        to,
        tripId);
  }
}
