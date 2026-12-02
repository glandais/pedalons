package fr.pedalons.repository.route;

/**
 * The date of the latest live ride using a route through one of its groups, as HQL
 * (docs/LEDGER_*.md API-232).
 */
public final class RouteLastUse {
  private RouteLastUse() {}

  /** For the route bound to {@code alias}; null when no live ride uses it. */
  public static String of(String alias) {
    return "(select max(lu_g.ride.dateTime) from RideGroup lu_g where lu_g.route.id = "
        + alias
        + ".id and lu_g.ride.deleted = false)";
  }
}
