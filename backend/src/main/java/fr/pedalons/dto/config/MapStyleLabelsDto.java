package fr.pedalons.dto.config;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * The documents of one basemap whose labels are written in a given language (docs/LEDGER_*.md
 * API-261).
 *
 * <p>The client picks the entry of its own interface language and falls back on {@code
 * MapStyleDto.url} / {@code darkVariant} when the basemap announces none. The language is chosen by
 * the client rather than resolved here from {@code Accept-Language}: {@code GET /api/config} is
 * start-up data the clients keep under a single cache key, so a language changed during a session
 * would otherwise keep the previous URL.
 */
@Schema(description = "Style documents of a basemap with labels in one language")
@ValidateSchema
public record MapStyleLabelsDto(
    @Schema(
            description = "ISO 639-1 language code of the labels, lowercase, e.g. 'fr'",
            examples = "fr",
            required = true)
        String language,
    @Schema(
            description =
                "Style document to load instead of the basemap's 'url' for a client in this"
                    + " language.",
            required = true)
        String url,
    @Nullable
        @Schema(
            description =
                "Style document to load instead of the basemap's 'darkVariant' for a client in this"
                    + " language. Null when the basemap has no dark counterpart.")
        String darkVariant) {}
