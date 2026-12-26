package fr.pedalons.dto.messaging.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "The conversations of a ride, for one of its team's members")
@ValidateSchema
public record RideConversationsDto(
    @Nullable @Schema(description = "The discussion of the whole ride; null until someone writes")
        ConversationDto discussion,
    @Schema(
            description = "Whether the caller may write the first message of the discussion",
            required = true)
        boolean canOpenDiscussion,
    @Schema(description = "How many people read the discussion", required = true) int readerCount,
    @Schema(description = "One per group of the ride", required = true)
        List<GroupConversationDto> groups) {

  @Schema(description = "The channel of a group of a ride")
  @ValidateSchema
  public record GroupConversationDto(
      @Schema(description = "ID (TSID) of the group", required = true) String groupId,
      @Schema(
              description =
                  "Whether the caller reads the group's channel. False says nothing of whether"
                      + " there is one: registering to the group is what opens it",
              required = true)
          boolean readable,
      @Nullable @Schema(description = "The channel; null when not opened, or not readable")
          ConversationDto conversation,
      @Schema(
              description = "Whether the caller may open the channel: the captain, an organizer",
              required = true)
          boolean canOpen,
      @Nullable @Schema(description = "How many people read or would read it; null if not readable")
          Integer readerCount) {}
}
