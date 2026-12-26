package fr.pedalons.dto.rides.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(
    description =
        "The ticks that changed, never the whole list: whoever is not named stays as they are, and"
            + " the last write wins")
@ValidateSchema
public record RollCallRequest(
    @Schema(description = "At most 200, each person once", required = true)
        @NotEmpty
        @Size(max = 200)
        List<@NotNull @Valid RollCallMark> marks) {}
