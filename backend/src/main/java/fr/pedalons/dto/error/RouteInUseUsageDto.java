package fr.pedalons.dto.error;

import fr.pedalons.dto.publications.response.PublicationType;
import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * A ride or a trip, deleted or not, that keeps a route from being permanently deleted: one entry of
 * {@link RouteInUseDetails#getUsages()}. Carries no user-derived field: no creator, leader or
 * participant.
 */
@Schema(description = "A ride or trip that still uses the route, deleted ones included")
@ValidateSchema
public record RouteInUseUsageDto(
    @Schema(description = "RIDE or TRIP; a stage is reported under its trip", required = true)
        PublicationType type,
    @Schema(description = "Ride or trip URL slug, in the route's team", required = true)
        String slug,
    @Schema(description = "Ride or trip name", required = true) String name,
    @Schema(description = "Name of the stage when the reference is a trip stage")
        @Nullable String stageName,
    @Schema(description = "The ride, trip or stage is in the trash", required = true)
        boolean deleted,
    @Schema(description = "Date and time of the ride or trip", required = true) Instant dateTime) {}
