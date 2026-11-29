package fr.pedalons.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;

@RequiredArgsConstructor
@Getter
public enum RouteSortBy {
  DISTANCE("te.distance"),
  ELEVATION_GAIN("te.elevationGain"),
  HILLINESS("te.hilliness"),
  DATE_TIME("te.dateTime"),
  /** Not a column: RouteRepository orders by RouteLastUse (docs/LEDGER_*.md API-232). */
  LAST_USED(null);

  final @Nullable String field;
}
