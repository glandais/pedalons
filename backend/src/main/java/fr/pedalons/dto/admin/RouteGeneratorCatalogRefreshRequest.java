package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(
    description =
        "Which teams to prepare the route generator's catalog for now: the nightly pass, by hand")
@ValidateSchema
public record RouteGeneratorCatalogRefreshRequest(
    @Schema(description = "Only this team (default: every served team of every domain)")
        @Nullable String teamId,
    @Schema(
            description =
                "List the teams and cells, without calling the engine or writing anything",
            examples = "true",
            required = true)
        boolean dryRun) {}
