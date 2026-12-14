package fr.pedalons.dto.config;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "The main site, from a team's own domain (docs/LEDGER_*.md API-269)")
@ValidateSchema
public record MainSiteDto(
    @Schema(description = "The main site's name", required = true) String name,
    @Schema(description = "Its origin, without a final slash", required = true) String url) {}
