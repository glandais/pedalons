package fr.pedalons.dto.rides.response;

import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "After the ride: who came and how it went")
@ValidateSchema
public record RideStoryDto(
    @Nullable @Schema(description = "Free text, never a number to add up") String turnout,
    @Nullable @Schema(description = "Plain text about the ride, no markdown") String text,
    @Schema(description = "The last person who wrote", required = true) PublicUserDto author,
    @Schema(
            description = "Whether they were the group's capitaine when they wrote",
            required = true)
        boolean authorIsLeader,
    @Schema(description = "Whether the caller may report this text", required = true)
        boolean canReport,
    @Schema(required = true) Instant updatedAt,
    @Schema(description = "To send back as expectedVersion", required = true) long version) {}
