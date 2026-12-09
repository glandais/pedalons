package fr.pedalons.dto.config;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * One basemap the clients may offer in their style switcher.
 *
 * <p>The list is served rather than compiled in because it used to be hard-coded on both clients —
 * the web shipped its own {@code mapStyles.ts} table and the mobile app a single {@code
 * tiles.versatiles.org/...} template, so changing a tile provider meant shipping two releases, and
 * the two lists had already drifted apart. Both now read this one, which changes with a restart.
 *
 * <p>Each basemap also declares how the relief shading takes on it (docs/LEDGER_*.md BRAND-12).
 */
@Schema(description = "A basemap style the clients may offer")
@ValidateSchema
public record MapStyleDto(
    @Schema(description = "Stable style identifier, e.g. 'cycling'", required = true) String id,
    @Schema(description = "Human-readable label for the style switcher", required = true)
        String label,
    @Schema(
            description =
                "Section the switcher should list this style under — 'vector', 'satellite' or"
                    + " 'raster'. Clients group consecutive styles sharing a value and localise the"
                    + " heading themselves; an unknown value is rendered as its own section rather"
                    + " than dropped.",
            required = true)
        String group,
    @Schema(
            description =
                "URL of the MapLibre style document to load in light mode (or at all times when"
                    + " darkVariant is null). Either a third-party style document or, for a raster"
                    + " basemap the server wraps itself, a URL on /api/map/styles/{id}.json.",
            required = true)
        String url,
    @Nullable
        @Schema(
            description =
                "URL of the style document to load instead of 'url' when the client renders in dark"
                    + " mode. Null when the style has no dark counterpart — the client then keeps"
                    + " using 'url'.")
        String darkVariant,
    @Nullable
        @Schema(
            description =
                "Credit the style document does not declare itself, to be displayed IN ADDITION to"
                    + " the attribution the map engine derives from that document — not instead of"
                    + " it. Null for a style that credits itself (most of them) and for a raster"
                    + " basemap, whose credit is already on the source of the wrapper served at"
                    + " /api/map/styles/{id}.json. Non-null only where the provider ships no"
                    + " attribution at all, which would otherwise render the basemap uncredited.")
        String attribution,
    @Schema(
            description =
                "How the client shades the relief over this basemap when the hillshade switch is"
                    + " on, and when it renders the light document (url), or at all times when"
                    + " darkHillshade is null. FULL: shadows and light. SHADOW: the same shadows"
                    + " and exaggeration with a fully transparent light, for a basemap the light"
                    + " would veil (aerial imagery, a raster map). NONE: no hillshade layer at all,"
                    + " for a basemap that already draws its relief; the client then disables its"
                    + " hillshade switch, keeping the user's preference for the next basemap.",
            required = true)
        HillshadeMode hillshade,
    @Nullable
        @Schema(
            description =
                "The hillshade mode to apply instead of 'hillshade' when the client renders the"
                    + " dark document (darkVariant). Null: same as 'hillshade'. Meaningless on a"
                    + " style without darkVariant.")
        HillshadeMode darkHillshade,
    @Nullable
        @Schema(
            description =
                "Id of a layer of the style document (light and dark alike) under which the client"
                    + " inserts the hillshade layer, so that contours, water, roads and labels stay"
                    + " above the shading. Null, or naming a layer the loaded document lacks: the"
                    + " client inserts it under the first layer whose type is not background, fill,"
                    + " raster or hillshade, or on top when there is none. The client's own"
                    + " overlays (routes, markers) always stay above the hillshade.")
        String hillshadeBelow,
    @Nullable
        @Schema(
            description =
                "The same basemap with its labels in another language, one entry per language:"
                    + " the local name, and under it its translation in that language. A client"
                    + " loads the entry of its interface language instead of 'url' / 'darkVariant'"
                    + " and falls back on them when its language is not listed. Null when the"
                    + " basemap is published in one language only.")
        List<MapStyleLabelsDto> labels) {}
