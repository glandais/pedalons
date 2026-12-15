package fr.pedalons.service.route;

import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.routes.response.RouteLastUses;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.service.common.CallerRoles;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.List;
import org.jspecify.annotations.Nullable;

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

  /**
   * @param exceptRide the slug of a ride of the route's team left out, or null (docs/LEDGER_*.md
   *     WEB-260)
   */
  public RouteLastUses forPage(
      List<Route> routes, CallerRoles caller, @Nullable String exceptRide) {
    List<Long> ids =
        routes.stream()
            .filter(r -> caller.platformAdmin() || caller.moderates(r.getTeam().getId()))
            .map(Route::getId)
            .toList();
    if (ids.isEmpty()) {
      return RouteLastUses.NONE;
    }
    return new RouteLastUses(
        routeRepository.findLastUses(pedalonsContext.getDomainId(), ids, exceptRide));
  }
}
