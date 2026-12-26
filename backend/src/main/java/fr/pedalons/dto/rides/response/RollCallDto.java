package fr.pedalons.dto.rides.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "The roll call of one group")
@ValidateSchema
public record RollCallDto(
    @Schema(description = "Everyone registered in the group, by name", required = true)
        List<RollCallPersonDto> people,
    @Schema(description = "How many of them are ticked", required = true) int presentCount,
    @Schema(description = "When the roll call closes", required = true) Instant closesAt) {}
