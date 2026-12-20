package fr.pedalons.repository.route;

import fr.pedalons.enums.Status;
import java.time.Instant;
import java.util.Map;

/**
 * The weight of the route heat tile as it was written until 2026-12-20 (commit {@code 91d683b7b},
 * docs/LEDGER_*.md API-216): a correlated count per route, copied here word for word from the
 * former {@code RouteRideCount.of}. It is the oracle of {@link RouteRideCountEquivalenceTest} and
 * the « before » of {@link HeatTileBench} — never production code again: its trip term costs routes
 * × trips.
 */
final class LegacyRouteRideCount {
  private LegacyRouteRideCount() {}

  /** For the route bound to {@code alias}; never null (0 when nothing rode it). */
  static String of(String alias) {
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
  static Map<String, Object> params(Instant now) {
    return Map.of("rcPublished", Status.PUBLISHED, "rcNow", now);
  }
}
