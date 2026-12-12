package fr.pedalons.repository.route;

import fr.pedalons.enums.Status;
import java.time.Instant;
import java.util.Map;

/**
 * How many rides and trips of its own team rode a route, as HQL — the weight of the route heat tile
 * (docs/LEDGER_*.md API-216), written once so the edge-frequency map (API-209) can reuse it.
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
 */
public final class RouteRideCount {
  private RouteRideCount() {}

  /** For the route bound to {@code alias}; never null (0 when nothing rode it). */
  public static String of(String alias) {
    return "((select count(distinct rc_g.ride.id) from RideGroup rc_g"
        + " where rc_g.route.id = "
        + alias
        + ".id and rc_g.ride.team.id = "
        + alias
        + ".team.id and rc_g.ride.deleted = false and rc_g.ride.status = :rcPublished"
        + " and rc_g.ride.moderationHiddenAt is null and rc_g.startAt <= :rcNow)"
        + " + (select count(rc_t.id) from Trip rc_t"
        + " where rc_t.team.id = "
        + alias
        + ".team.id and rc_t.deleted = false and rc_t.status = :rcPublished"
        + " and rc_t.moderationHiddenAt is null"
        + " and ((rc_t.route.id = "
        + alias
        + ".id and rc_t.dateTime <= :rcNow)"
        + " or exists (select 1 from TripStage rc_s where rc_s.trip.id = rc_t.id"
        + " and rc_s.route.id = "
        + alias
        + ".id and rc_s.deleted = false and rc_s.status = :rcPublished"
        + " and rc_s.moderationHiddenAt is null"
        + " and coalesce(rc_s.dateTime, rc_t.dateTime) <= :rcNow))))";
  }

  /** The parameters {@link #of} binds. */
  public static Map<String, Object> params(Instant now) {
    return Map.of("rcPublished", Status.PUBLISHED, "rcNow", now);
  }
}
