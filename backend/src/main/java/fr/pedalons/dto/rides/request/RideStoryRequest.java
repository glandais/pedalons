package fr.pedalons.dto.rides.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(
    description =
        "The whole text of one group: a field left out is emptied, both empty removes the text")
@ValidateSchema
public record RideStoryRequest(
    @Nullable
        @Schema(description = "Who came, in words, up to 120 characters")
        @Size(max = 120)
        @AcceptableText
        String turnout,
    @Nullable
        @Schema(description = "How the ride went, plain text, up to 2000 characters")
        @Size(max = 2000)
        @AcceptableText
        String text,
    @Nullable
        @Schema(
            description =
                "The version of the text being replaced; omitted when none was seen. A mismatch is"
                    + " a 409 RIDE_STORY_CONFLICT.")
        Long expectedVersion) {}
