package fr.pedalons.service.route;

import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.routes.response.RouteLineageDto;
import fr.pedalons.dto.routes.response.RouteLineages;
import fr.pedalons.repository.route.RouteQuery;
import fr.pedalons.repository.route.RouteRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Resolves the parent of the variants of a page of routes, in bulk (docs/LEDGER_*.md API-246).
 *
 * <p><b>It costs a page, not a row</b>: none when no route of the page is a variant, otherwise one
 * query whatever the page size. A parent shows only if the caller may read it (the visibility of
 * the listing that asks) and it is not deleted; a parent that is gone (purged) or hidden leaves the
 * field out. The parent name and slug are route data, not member names.
 */
@ApplicationScoped
public class RouteLineageLookup {

  @Inject RouteRepository routeRepository;

  /**
   * @param visibility who asks and where: its caller and pinned team are kept, the teams are those
   *     of the page and deleted routes are left out. The teams are those of the <em>variants</em>,
   *     not of the listing, and {@code minRole} is dropped: a parent is in its variant's team, which
   *     the stricter clause of the page already admitted, so nothing more can come out.
   */
  public RouteLineages forPage(List<Route> routes, RouteQuery visibility) {
    Set<Long> parentIds = new HashSet<>();
    Set<Long> teamIds = new HashSet<>();
    for (Route route : routes) {
      if (route.getDerivedFromId() != null) {
        parentIds.add(route.getDerivedFromId());
        teamIds.add(route.getTeam().getId());
      }
    }
    if (parentIds.isEmpty()) {
      return RouteLineages.NONE;
    }
    RouteQuery query =
        RouteQuery.builder()
            .domainId(visibility.domainId())
            .pinnedTeamId(visibility.pinnedTeamId())
            .userId(visibility.userId())
            .teamIds(teamIds)
            .includeDeleted(false)
            .platformAdmin(visibility.platformAdmin())
            .build();
    Map<Long, Route> parents = new HashMap<>();
    for (Route parent : routeRepository.findLineageParents(query, parentIds)) {
      parents.put(parent.getId(), parent);
    }
    Map<Long, RouteLineageDto> byRoute = new HashMap<>();
    for (Route route : routes) {
      Route parent = parents.get(route.getDerivedFromId());
      // Same team only: written so at creation, checked again on read
      if (parent != null && parent.getTeam().getId().equals(route.getTeam().getId())) {
        byRoute.put(route.getId(), RouteLineageDto.of(parent, route));
      }
    }
    return byRoute.isEmpty() ? RouteLineages.NONE : new RouteLineages(byRoute);
  }
}
