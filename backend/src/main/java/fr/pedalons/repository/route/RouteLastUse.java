package fr.pedalons.repository.route;

import fr.pedalons.repository.ride.RideFirstStart;

/**
 * When the latest live ride using a route through one of its groups leaves, as HQL
 * (docs/LEDGER_*.md API-232): the ride's first departure, whatever route that group rides — the
 * time its card shows (docs/LEDGER_*.md API-345).
 */
public final class RouteLastUse {
  private RouteLastUse() {}

  /** The bound parameter {@link #of(String, boolean)} reads: the slug of the ride left out. */
  public static final String EXCEPT_RIDE_PARAM = "lastUsedExceptRide";

  /** For the route bound to {@code alias}; null when no live ride uses it. */
  public static String of(String alias) {
    return of(alias, false);
  }

  /**
   * For the route bound to {@code alias}; null when no live ride uses it.
   *
   * <p>With {@code exceptRide}, the ride of the route's team whose slug is bound to {@link
   * #EXCEPT_RIDE_PARAM} does not count: the ride sheet asks for the routes it offers without the
   * ride being filled in, whose own draft would otherwise give its own date (docs/LEDGER_*.md
   * WEB-260). Every other ride counts, drafts included — the rule of API-232 stays.
   */
  public static String of(String alias, boolean exceptRide) {
    return "(select max("
        + RideFirstStart.jpql("lu_r")
        + ") from RideGroup lu_g join lu_g.ride lu_r where lu_g.route.id = "
        + alias
        + ".id and lu_r.deleted = false"
        + (exceptRide
            ? " and not (lu_r.slug = :"
                + EXCEPT_RIDE_PARAM
                + " and lu_r.team.id = "
                + alias
                + ".team.id)"
            : "")
        + ")";
  }
}
