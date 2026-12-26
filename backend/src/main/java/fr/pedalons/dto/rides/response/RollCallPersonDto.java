package fr.pedalons.dto.rides.response;

import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "One person registered in the group")
@ValidateSchema
public record RollCallPersonDto(
    @Schema(description = "The person", required = true) PublicUserDto user,
    @Schema(description = "Whether they are ticked as there", required = true) boolean present) {}
