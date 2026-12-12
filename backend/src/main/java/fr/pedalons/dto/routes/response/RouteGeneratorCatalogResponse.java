package fr.pedalons.dto.routes.response;

import fr.pedalons.common.GeoPoint;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.RouteGeneratorType;
import java.time.Instant;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(
    description =
        "The loops the route generator prepared during the night from the team's usual start: at"
            + " most one per bearing, for one ride type and one distance band")
@ValidateSchema
public record RouteGeneratorCatalogResponse(
    @Schema(description = "The ride type served", required = true) RouteGeneratorType type,
    @Schema(
            description =
                "The distance band served, in kilometres: the one nearest the distance asked",
            required = true)
        int distanceKm,
    @Nullable
        @Schema(
            description =
                "The team's usual start: its default start place, otherwise its location. Absent"
                    + " when it has neither")
        GeoPoint start,
    @Nullable
        @Schema(
            description =
                "When the oldest of the routes was prepared. Absent when nothing is prepared")
        Instant preparedAt,
    @Schema(
            description =
                "The loops, by bearing from north clockwise; empty when nothing is prepared (the"
                    + " catalog is off, the start moved since the night, MTB, a new team)",
            required = true)
        List<RouteGeneratorCatalogEntryDto> routes) {}
