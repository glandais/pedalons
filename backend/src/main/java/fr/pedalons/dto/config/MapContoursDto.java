package fr.pedalons.dto.config;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * The contour lines a client may draw over a basemap, as ready-made vector tiles.
 *
 * <p>For the mobile app, whose map engine cannot compute them: the site draws finer ones from {@link
 * MapTerrainDto} in the browser and ignores this (docs/LEDGER_*.md MOB-252, WEB-319).
 *
 * <p>A tile template rather than a TileJSON URL, unlike {@link MapTerrainDto}: the TileJSON of the
 * tile server names its tiles by a relative path, which MapLibre does not resolve.
 */
@Schema(description = "The contour lines served as vector tiles")
@ValidateSchema
public record MapContoursDto(
    @Schema(
            description =
                "Absolute template of the vector tiles, with {z}, {x} and {y}. Their only layer is"
                    + " 'contours': one line per height, 'ele' in metres, 'level' 1 for a major"
                    + " line and 0 for a minor one.",
            required = true)
        String tileUrl,
    @Schema(description = "Shallowest zoom that has tiles", required = true) int minZoom,
    @Schema(
            description = "Deepest zoom that has tiles; a client enlarges them above it",
            required = true)
        int maxZoom,
    @Schema(
            description = "Credit to show while the lines are on, an HTML fragment with links",
            required = true)
        String attribution) {}
