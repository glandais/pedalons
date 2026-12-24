package fr.pedalons.dto.ridetemplates.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * When each ride of a programme publishes itself: so many days before its date, at a wall time of
 * its zone (docs/LEDGER_*.md WEB-410). Read once at creation, stored nowhere: each ride gets its own
 * {@code publishAt}, which a later change of the ride's date does not move.
 */
@Schema(description = "When each ride of a programme publishes itself, relative to its date")
@ValidateSchema
public record RideSeriesPublication(
    @Schema(description = "Days before the ride's date, 0 to " + MAX_DAYS_BEFORE, required = true)
        @NotNull
        @Min(0)
        @Max(MAX_DAYS_BEFORE)
        Integer daysBefore,
    @Schema(description = "Wall time of the publication, in the ride's zone", required = true)
        @NotNull
        LocalTime time) {

  /** A monthly ride; beyond, a weekly programme would have more than four rides open at once. */
  public static final int MAX_DAYS_BEFORE = 30;
}
