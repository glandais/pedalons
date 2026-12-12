package fr.pedalons.dto.routes.response;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.CompassPoint;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "One loop of the route generator's catalog: the one prepared for a bearing")
@ValidateSchema
public record RouteGeneratorCatalogEntryDto(
    @Schema(description = "The bearing the loop was asked towards", required = true)
        CompassPoint bearing,
    @Schema(description = "The loop", required = true) GeneratedRouteDto route) {}
