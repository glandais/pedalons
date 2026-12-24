package fr.pedalons.repository.ride;

/**
 * When a ride leaves, as a query reads it: the earliest start of its groups, its own time without
 * one (docs/LEDGER_*.md API-343) — {@code Ride.firstStart()} in a single statement. Computed, never
 * stored: {@code ride_groups.start_at} is written by every release, so a rolling deploy and a
 * rollback need nothing.
 */
public final class RideFirstStart {
  private RideFirstStart() {}

  /** HQL, for the ride (or publication) bound to {@code alias}; its own time for any other row. */
  public static String jpql(String alias) {
    return "coalesce((select min(fs_g.startAt) from RideGroup fs_g where fs_g.ride.id = "
        + alias
        + ".id), "
        + alias
        + ".dateTime)";
  }

  /** The same in SQL, for the {@code team_entities} row bound to {@code alias}. */
  public static String sql(String alias) {
    return "coalesce((select min(fs_g.start_at) from ride_groups fs_g where fs_g.ride_id = "
        + alias
        + ".id), "
        + alias
        + ".date_time)";
  }
}
