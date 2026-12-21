package fr.pedalons.dto.router.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** Lines to fit on the road graph, each already in the direction they will be ridden. */
public record RouteMatchRequest(
    @Schema(
            description =
                "Bicycle profile whose ride type the engine fits for: BIKE and FASTBIKE (road),"
                    + " GRAVEL, MTB. Any other profile is refused (VALIDATION).",
            required = true)
        @NotNull
        RouterProfile profile,
    @Schema(
            description =
                "Slug of the team the route is being drawn for. When present, the team must have"
                    + " the route planner enabled and the caller must be allowed to create routes"
                    + " in it. When absent, the domain's GPX planner must be enabled.")
        @Size(max = 250)
        @Nullable String teamSlug,
    @Schema(
            description =
                "The lines to fit, 1 to 8, each an encoded polyline (precision 6, latitude then"
                    + " longitude) ALREADY in the wanted direction: the server never reverses"
                    + " anything. Several lines because straight lines drawn on purpose stay as"
                    + " they are: the client only sends the pieces between them. Each is bounded"
                    + " in points and in length by the engine's announced limits; too large is"
                    + " ROUTING_SEGMENT_TOO_LONG, unreadable or under two distinct points is"
                    + " VALIDATION.",
            required = true)
        @NotEmpty
        @Size(max = 8)
        List<@NotNull @Size(min = 1, max = 60_000) String> lines) {}
