package fr.pedalons.dto.ridetemplates.request;

import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * A programme of rides made from one template: « this template, these eight Sundays »
 * (docs/LEDGER_*.md WEB-254). Only the dates: everything else comes from the template.
 */
@Schema(description = "Rides to create from a ride template, one per date")
@ValidateSchema
public record RideSeriesRequest(
    @Schema(
            description =
                "The rides' dates, 1 to "
                    + MAX_DATES
                    + ", all distinct, each a wall time without offset read in the ride's zone"
                    + " like RideRequest.dateTime. In any order: the rides are numbered in"
                    + " chronological order.",
            required = true)
        @NotNull
        @Size(min = 1, max = MAX_DATES)
        List<@NotNull EventDateTime> dateTimes) {

  /** Six months of weekly rides: a season, what a club programmes at once (WEB-254, D9). */
  public static final int MAX_DATES = 26;
}
