package fr.pedalons.repository.ride;

import fr.pedalons.domain.ride.Ride;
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
public class RideRepository implements TeamEntityRepository<Ride, TeamEntityQueryBasic> {
  @Override
  public TeamEntityType getEntityType() {
    return TeamEntityType.RIDE;
  }

  @Override
  public EntityType getAllEntityType() {
    return EntityType.RIDE;
  }

  /**
   * The first departure of the ride's groups, for the order and the bounds (docs/LEDGER_*.md
   * API-345).
   */
  @Override
  public String startKey(TeamEntityQueryBasic query) {
    return RideFirstStart.jpql("te");
  }

  /**
   * Locks the ride row ({@code SELECT … FOR UPDATE}) until the end of the transaction, and reloads
   * it. Taken by {@code RideService.joinGroup} before its checks: two joins of the same ride run one
   * after the other, so the second sees the first's participation — the place it took in a capped
   * group (docs/LEDGER_*.md API-98) and the rider already registered in another group of the ride
   * (docs/LEDGER_*.md API-99). Neither rule has a constraint behind it: the only unique index is
   * {@code (ride_group_id, user_id)}. The ride rather than the group, because API-99 spans two
   * groups. A refresh rather than {@code lock()}: an organiser's edit committed since the ride was
   * read would fail a plain lock's version check.
   */
  public void lockForJoin(Ride ride) {
    getEntityManager().refresh(ride, LockModeType.PESSIMISTIC_WRITE);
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
   * Find the rides that reference a route through one of their groups ({@code group.route}). The {@code query} carries the domain/visibility filters, so
   * only rides the caller may see are returned. Each ride yields at most one row, so the result is
   * already deduplicated.
   */
  public List<Ride> findByRouteId(TeamEntityQueryBasic query, Long routeId) {
    QueryShape shape = new QueryShape("te", getEntityType().getTypeName() + " te", true);
    PedalonsQuery pedalonsQuery = getPedalonsQuery(query, true, shape);
    pedalonsQuery.and(
        "EXISTS (select 1 from RideGroup g where g.ride = te and g.route.id = :routeId)",
        Map.of("routeId", routeId));
    return findAll(pedalonsQuery);
  }

  /** A departure of a ride to remind: the groups leaving at {@code startAt}. */
  public record DueReminder(Ride ride, Instant startAt) {}

  /**
   * The departures in {@code [from, to)} of published rides — those of the groups someone registered
   * to, one per distinct ride and instant (docs/LEDGER_*.md API-343) —, on every domain: what {@code
   * RideReminderScheduler} reminds. Riderless groups are left out: their reminder would reach
   * nobody. So are the rides of a team that turned its rides or its routes off: the ride answers
   * 404 then, by the same rule as {@code TeamEntityRepository} (docs/LEDGER_*.md API-286). And
   * those of a deactivated domain, whose site is down (docs/LEDGER_*.md API-313).
   */
  public List<DueReminder> findToRemind(Instant from, Instant to) {
    return getEntityManager()
        .createQuery(
            "select r, g.startAt from RideGroup g join g.ride r where r.status = :status"
                + " and r.deleted = false and r.team.deleted = false"
                + " and r.team.enableRides = true and r.team.enableRoutes = true"
                + " and r.team.domain.active = true and r.team.domain.deleted = false"
                + " and g.startAt >= :from and g.startAt < :to and exists (select 1 from"
                + " RideParticipation p where p.rideGroup = g)"
                + " order by g.startAt, g.id",
            Object[].class)
        .setParameter("status", Status.PUBLISHED)
        .setParameter("from", from)
        .setParameter("to", to)
        .getResultStream()
        .map(row -> new DueReminder((Ride) row[0], (Instant) row[1]))
        .distinct()
        .toList();
  }

  /**
   * The rides the weather planner prepares a forecast for: published, not deleted, leaving within
   * {@code [from, to]}, or left but not over by {@code from}, of a team whose rides and routes are
   * on — the ride answers 404 otherwise, as in {@link #findToRemind} (docs/LEDGER_*.md API-313), and of a domain in service.
   * Across every domain on purpose — the weather cache is global (see {@code
   * fr.pedalons.domain.weather}) and this feeds no response.
   *
   * <p>Not over by {@code from} rather than leaving after it: a ride under way keeps its forecast to
   * its end (docs/LEDGER_*.md API-170), so its cells — a later group's included — stay fresh. The
   * end is the stored one; a row an older backend left without it counts until its departure only.
   */
  public List<Ride> findForWeather(Instant from, Instant to) {
    return list(
        "from Ride r where r.status = ?1 and r.deleted = false and r.team.deleted = false"
            + " and r.team.enableRides = true and r.team.enableRoutes = true"
            + " and r.team.domain.active = true and r.team.domain.deleted = false"
            + " and coalesce(r.endDateTime, r.dateTime) >= ?2 and "
            + RideFirstStart.jpql("r")
            + " <= ?3",
        Status.PUBLISHED,
        from,
        to);
  }

  /**
   * {@link #findForWeather(Instant, Instant)} for one ride: empty when it is not published, not
   * live, or outside the window (docs/LEDGER_*.md API-240).
   */
  public java.util.Optional<Ride> findForWeather(long rideId, Instant from, Instant to) {
    return find(
            "from Ride r where r.id = ?1 and r.status = ?2 and r.deleted = false"
                + " and r.team.deleted = false"
                + " and r.team.enableRides = true and r.team.enableRoutes = true"
                + " and r.team.domain.active = true and r.team.domain.deleted = false"
                + " and coalesce(r.endDateTime, r.dateTime) >= ?3 and "
                + RideFirstStart.jpql("r")
                + " <= ?4",
            rideId,
            Status.PUBLISHED,
            from,
            to)
        .firstResultOptional();
  }
}
