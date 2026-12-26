package fr.pedalons.dto.rides.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "When a group's roll call is open: from opensAt, up to closesAt excluded")
@ValidateSchema
public record RollCallWindowDto(
    @Schema(description = "When the roll call opens", required = true) Instant opensAt,
    @Schema(description = "When the roll call closes", required = true) Instant closesAt) {}
