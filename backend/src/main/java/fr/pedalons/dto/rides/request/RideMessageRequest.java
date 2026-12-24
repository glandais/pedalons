package fr.pedalons.dto.rides.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "A short message to the people registered to a ride")
@ValidateSchema
public record RideMessageRequest(
    @Schema(
            description = "Plain text; line breaks and runs of spaces are flattened to one space",
            required = true)
        @NotBlank
        @Size(max = RideMessageRequest.MAX_LENGTH)
        @AcceptableText
        String message,
    @Nullable
        @Schema(description = "ID (TSID) of the one group to write to; absent for every group")
        String groupId) {

  /** No longer than the quote a notification keeps, so that the text is never cut. */
  public static final int MAX_LENGTH = 280;
}
