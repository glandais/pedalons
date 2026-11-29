package fr.pedalons.dto.routes.response;

import java.time.Instant;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * When the latest ride using each route of a page leaves, for the routes the caller may be told it
 * about (docs/LEDGER_*.md API-232). A route absent from the map has no date to show: never used, or
 * not for this caller.
 *
 * <p>Built by {@code fr.pedalons.service.route.RouteLastUseLookup}, one query for a whole page.
 */
public record RouteLastUses(Map<Long, Instant> byRoute) {

  /** Nothing to tell. */
  public static final RouteLastUses NONE = new RouteLastUses(Map.of());

  public @Nullable Instant forRoute(@Nullable Long routeId) {
    return routeId == null ? null : byRoute.get(routeId);
  }
}
