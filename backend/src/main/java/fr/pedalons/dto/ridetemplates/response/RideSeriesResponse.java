package fr.pedalons.dto.ridetemplates.response;

import fr.pedalons.dto.rides.response.RideDto;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** The rides a programme created, soonest first (docs/LEDGER_*.md WEB-254). */
@Schema(description = "Rides created from a ride template")
public record RideSeriesResponse(
    @Schema(description = "The rides created, in chronological order", required = true)
        List<RideDto> rides) {}
