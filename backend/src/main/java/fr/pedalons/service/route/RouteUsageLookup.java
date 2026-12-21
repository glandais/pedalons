package fr.pedalons.service.route;

import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.RouteInUseDetails;
import fr.pedalons.dto.error.RouteInUseUsageDto;
import fr.pedalons.dto.publications.response.PublicationType;
import fr.pedalons.service.common.CallerRoles;
import fr.pedalons.service.common.MemberNamesVisibility;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Where a route is still used, deleted rides, trips and stages included: what keeps it from being
 * permanently deleted. Three queries whatever the number of usages. Ride templates carry no route,
 * so they never block it.
 */
@ApplicationScoped
public class RouteUsageLookup {

  static final int MAX_USAGES = 50;

  @Inject EntityManager em;
  @Inject MemberNamesVisibility memberNamesVisibility;

  /**
   * How many distinct live rides and trips use the route (a ride through a group, a trip directly
   * or through a live stage), whoever may see them; none of a deleted team. Two queries
   * (docs/LEDGER_*.md API-250).
   */
  public int countLive(Long routeId) {
    Long rides =
        em.createQuery(
                "select count(distinct r.id) from RideGroup g join g.ride r"
                    + " where g.route.id = :id and r.deleted = false and r.team.deleted = false",
                Long.class)
            .setParameter("id", routeId)
            .getSingleResult();
    Long trips =
        em.createQuery(
                "select count(t) from Trip t where t.deleted = false and t.team.deleted = false"
                    + " and (t.route.id = :id or exists (select 1 from TripStage s where s.trip = t"
                    + " and s.deleted = false and s.route.id = :id))",
                Long.class)
            .setParameter("id", routeId)
            .getSingleResult();
    return Math.toIntExact(rides + trips);
  }

  /** Throws {@code ROUTE_IN_USE} (409) when anything still points at the route. */
  public void requireUnused(Team team, Route route) {
    Long routeId = route.getId();
    List<Object[]> rideRows =
        em.createQuery(
                "select distinct r.id, r.slug, r.name, r.dateTime, r.deleted, r.team.id"
                    + " from RideGroup g join g.ride r where g.route.id = :id",
                Object[].class)
            .setParameter("id", routeId)
            .getResultList();
    List<Object[]> tripRows =
        em.createQuery(
                "select t.id, t.slug, t.name, t.dateTime, t.deleted, t.team.id from Trip t"
                    + " where t.route.id = :id",
                Object[].class)
            .setParameter("id", routeId)
            .getResultList();
    List<Object[]> stageRows =
        em.createQuery(
                "select s.name, s.deleted, t.slug, t.name, t.dateTime, t.deleted, t.team.id"
                    + " from TripStage s join s.trip t where s.route.id = :id",
                Object[].class)
            .setParameter("id", routeId)
            .getResultList();
    if (rideRows.isEmpty() && tripRows.isEmpty() && stageRows.isEmpty()) {
      return;
    }

    // Distinct rides: a ride with two groups on the route is one ride.
    // Every reference is counted; only those of the route's own team are listed (and linked).
    Long ownTeam = team.getId();
    Set<Object> seenRides = new HashSet<>();
    List<RouteInUseUsageDto> usages = new ArrayList<>();
    int rides = 0;
    for (Object[] r : rideRows) {
      if (seenRides.add(r[0])) {
        rides++;
        if (!ownTeam.equals(r[5])) {
          continue;
        }
        usages.add(
            new RouteInUseUsageDto(
                PublicationType.RIDE,
                (String) r[1],
                (String) r[2],
                null,
                (Boolean) r[4],
                (Instant) r[3]));
      }
    }
    for (Object[] t : tripRows) {
      if (!ownTeam.equals(t[5])) {
        continue;
      }
      usages.add(
          new RouteInUseUsageDto(
              PublicationType.TRIP,
              (String) t[1],
              (String) t[2],
              null,
              (Boolean) t[4],
              (Instant) t[3]));
    }
    for (Object[] s : stageRows) {
      if (!ownTeam.equals(s[6])) {
        continue;
      }
      usages.add(
          new RouteInUseUsageDto(
              PublicationType.TRIP,
              (String) s[2],
              (String) s[3],
              (String) s[0],
              (Boolean) s[1] || (Boolean) s[5],
              (Instant) s[4]));
    }

    // Names of content, never of members; still only for who may read the trash of the team.
    CallerRoles caller = memberNamesVisibility.callerRoles(team.getId());
    var role = caller.roleIn(team.getId());
    boolean mayList = caller.platformAdmin() || (role != null && role.isAdmin());
    List<RouteInUseUsageDto> listed = List.of();
    boolean truncated = false;
    if (mayList) {
      List<RouteInUseUsageDto> sorted =
          usages.stream()
              .sorted(Comparator.comparing(RouteInUseUsageDto::dateTime).reversed())
              .toList();
      truncated = sorted.size() > MAX_USAGES;
      listed = truncated ? sorted.subList(0, MAX_USAGES) : sorted;
    }
    throw new ConflictException(
        ErrorCode.ROUTE_IN_USE,
        new RouteInUseDetails(rides, tripRows.size(), stageRows.size(), listed, truncated),
        null);
  }
}
