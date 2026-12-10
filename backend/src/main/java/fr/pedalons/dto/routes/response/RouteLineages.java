package fr.pedalons.dto.routes.response;

import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * The parent of each variant of a page of routes, for the parents the caller may read (docs/LEDGER_*.md
 * API-246). A route absent from the map has none to show: not a variant, or its parent is deleted
 * or not readable by the caller.
 *
 * <p>Built by {@code fr.pedalons.service.route.RouteLineageLookup}, at most one query for a whole
 * page.
 */
public record RouteLineages(Map<Long, RouteLineageDto> byRoute) {

  /** Nothing to tell. */
  public static final RouteLineages NONE = new RouteLineages(Map.of());

  public @Nullable RouteLineageDto forRoute(@Nullable Long routeId) {
    return routeId == null ? null : byRoute.get(routeId);
  }
}
