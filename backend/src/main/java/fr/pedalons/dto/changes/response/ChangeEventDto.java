package fr.pedalons.dto.changes.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * Payload of the {@code change} event of {@code GET /api/me/changes} (docs/LEDGER_*.md API-243): a
 * signal that something changed, never its content. The client reads the object again with its own
 * credentials. No name, author, avatar or user id travels here.
 */
@Schema(
    description = "A change signal: what kind of object changed and how; read it again to see it")
@ValidateSchema
public record ChangeEventDto(
    @Schema(
            description = "Kind of object that changed",
            enumeration = {"ROUTE", "RIDE", "TRIP", "PREVIEW"},
            required = true)
        String type,
    @Nullable
        @Schema(
            description = "Slug of the owning team; null for a GPX preview (no team)",
            examples = "les-cadets")
        String team,
    @Nullable
        @Schema(
            description = "Slug of the object; null for a GPX preview (see id)",
            examples = "sortie-du-dimanche")
        String slug,
    @Schema(
            description =
                "API identifier of the object: the TSID for a route, ride or trip, the public UUID"
                    + " for a GPX preview",
            required = true)
        String id,
    @Schema(
            description =
                "What happened: CREATED, EDITED, STATUS, TRACK, ELEVATION_HD, DELETED, RESTORED,"
                    + " WEATHER, THUMBNAIL, STORY (a text written after a ride, since 23.5.0)."
                    + " Unknown values must be ignored.",
            required = true)
        List<String> natures,
    @Nullable
        @Schema(
            description =
                "The object's slug before this change, when the change gave it a new one (always"
                    + " with EDITED): a page open under the old address reads it again there, the"
                    + " server resolving the old slug",
            examples = "ancienne-sortie")
        String previousSlug) {}
