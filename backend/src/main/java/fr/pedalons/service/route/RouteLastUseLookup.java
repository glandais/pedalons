package fr.pedalons.service.route;

import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.routes.response.RouteLastUses;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.service.common.CallerRoles;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.List;

/**
 * Resolves the last-use date of a page of routes, in bulk (docs/LEDGER_*.md API-232).
 *
 * <p><b>It costs a page, not a row</b>: one query whatever the page size, none when no route of the
 * page is one the caller organises or administers. The rule is per row: on the cross-team list only
 * the rows of such teams get a date. Platform admins get every row.
 */
@ApplicationScoped
public class RouteLastUseLookup {

  @Inject RouteRepository routeRepository;

  @Inject PedalonsQueryContext pedalonsContext;

  public RouteLastUses forPage(List<Route> routes, CallerRoles caller) {
    List<Long> ids =
        routes.stream()
            .filter(r -> caller.platformAdmin() || caller.moderates(r.getTeam().getId()))
            .map(Route::getId)
            .toList();
    if (ids.isEmpty()) {
      return RouteLastUses.NONE;
    }
    return new RouteLastUses(routeRepository.findLastUses(pedalonsContext.getDomainId(), ids));
  }
}
