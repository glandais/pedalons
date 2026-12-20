package fr.pedalons.repository.route;

import fr.pedalons.enums.Status;
import java.time.Instant;
import java.util.Map;

/**
 * How many rides and trips of a team rode each of its routes, as HQL — the weight of the route heat
 * tile (docs/LEDGER_*.md API-216), written once so the edge-frequency map (API-209) can reuse it.
 *
 * <p>A publication counts <strong>once</strong> for a route when it belongs to the route's team,
 * is not deleted, is {@code PUBLISHED} (neither a draft nor cancelled), is not hidden by moderation,
 * and has ridden it before {@code :rcNow}:
 *
 * <ul>
 *   <li>a ride, through any of its groups on that route whose start is past — three groups of one
 *       ride on the same route count one;
 *   <li>a trip, through its own route when the trip has started, or through a live stage on that
 *       route whose day is past (the trip's start when the stage has no date) — a trip whose route
 *       and a stage share the route counts one. A stage counts only when it is itself live: not
 *       deleted, {@code PUBLISHED} and not hidden by moderation.
 * </ul>
 *
 * <p>The same team is required so that the weight never reveals another team's activity. The
 * instant is a parameter, never {@code current_timestamp}, so tests are deterministic.
 *
 * <p><strong>Computed once per query, for one team</strong> ({@code :rcTeam}): the weights are a
 * joined subquery that starts from the team's publications and groups once by route, not a
 * correlated count per route. The per-route form cost routes × trips (the {@code or} between a
 * trip's own route and its stages), and twice, once to filter and once to project — see
 * docs/research/2026-12-20-mesure-tuile-chaleur-reecriture.md. Do not bring it back into a {@code
 * where}; {@code LegacyRouteRideCount} (tests) keeps it as the oracle of the counts.
 *
 * <p>The three branches yield (route, publication) pairs and {@code union} removes the duplicates:
 * that is what counts a ride once whatever its groups, and a trip once whether it rode the route as
 * its own, through a stage, or both. Ride and trip ids never collide (TSID).
 */
public final class RouteRideCount {
  private RouteRideCount() {}

  /** The number of rides and trips that rode the joined route; at least 1, see {@link #join}. */
  public static final String COUNT = "rc_w.n";

  private static final String WEIGHTS =
      "(select rc_u.routeId as routeId, count(*) as n from ("
          + "select rc_g.route.id as routeId, rc_g.ride.id as publicationId from RideGroup rc_g"
          + " where rc_g.route.id is not null and rc_g.ride.team.id = :rcTeam"
          + " and rc_g.ride.deleted = false and rc_g.ride.status = :rcPublished"
          + " and rc_g.ride.moderationHiddenAt is null and rc_g.startAt <= :rcNow"
          + " union"
          + " select rc_t.route.id as routeId, rc_t.id as publicationId from Trip rc_t"
          + " where rc_t.route.id is not null and rc_t.team.id = :rcTeam"
          + " and rc_t.deleted = false and rc_t.status = :rcPublished"
          + " and rc_t.moderationHiddenAt is null and rc_t.dateTime <= :rcNow"
          + " union"
          + " select rc_s.route.id as routeId, rc_st.id as publicationId"
          + " from TripStage rc_s join rc_s.trip rc_st"
          + " where rc_s.route.id is not null and rc_st.team.id = :rcTeam"
          + " and rc_st.deleted = false and rc_st.status = :rcPublished"
          + " and rc_st.moderationHiddenAt is null"
          + " and rc_s.deleted = false and rc_s.status = :rcPublished"
          + " and rc_s.moderationHiddenAt is null"
          + " and coalesce(rc_s.dateTime, rc_st.dateTime) <= :rcNow"
          + ") rc_u group by rc_u.routeId)";

  /**
   * The from-clause fragment that joins the weights to the route bound to {@code alias}: an inner
   * join, so a route nothing rode has no row. The route must be of {@code :rcTeam} itself — the
   * same-team rule holds here, whatever the caller filters on.
   */
  public static String join(String alias) {
    return " join "
        + WEIGHTS
        + " rc_w on rc_w.routeId = "
        + alias
        + ".id and "
        + alias
        + ".team.id = :rcTeam";
  }

  /** The parameters {@link #join} binds. */
  public static Map<String, Object> params(Long teamId, Instant now) {
    return Map.of("rcTeam", teamId, "rcPublished", Status.PUBLISHED, "rcNow", now);
  }
}
