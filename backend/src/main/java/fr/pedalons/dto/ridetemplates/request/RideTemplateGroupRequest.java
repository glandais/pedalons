package fr.pedalons.dto.ridetemplates.request;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.Practice;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import lombok.Builder;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Ride template group request")
@ValidateSchema
@Builder
public record RideTemplateGroupRequest(
    @Nullable @Schema(description = "Group ID (TSID) - only for updates") String id,
    @Schema(description = "Group name", required = true) @NotBlank @Size(min = 1, max = 200)
        String name,
    @Nullable LocalTime time,
    @Nullable @Schema(description = "Average speed in km/h", examples = "25") Float averageSpeed,
    @Nullable
        @Schema(
            description =
                "Maximum participants. Ignored when the team does not manage group sizes"
                    + " (TeamDetailDto.enableGroupCapacity): the stored value is kept.",
            examples = "15")
        Integer maxParticipants,
    @Nullable
        @Schema(
            description =
                "What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update"
                    + " then clears it.")
        Practice practice,
    @Nullable
        @Schema(
            description =
                "Slug of a route of this team, copied onto this group of the rides created from the"
                    + " template. Omitted or null: unchanged on an update, none for a new group. A"
                    + " deleted or unknown route is a 404; a TEAM route under a template that is"
                    + " not TEAM is refused with INCOMPATIBLE_VISIBILITY (see"
                    + " RideTemplateRequest.alignVisibility).")
        String routeSlug,
    @Nullable
        @Schema(
            description =
                "True: removes the group's route. With routeSlug: 400. Omitted, null or false:"
                    + " nothing is removed.")
        Boolean clearRoute,
    @Nullable
        @Schema(
            description =
                "ID (TSID) of the member who leads this group, copied onto the rides created from"
                    + " the template. Must belong to the team, else 400"
                    + " (RIDE_GROUP_LEADER_NOT_MEMBER). Omitted or null: unchanged on an update,"
                    + " none for a new group. Ignored when the team has no capitaines"
                    + " (TeamDetailDto.enableGroupLeader): the stored one is kept.",
            examples = "0h4a8xzk8jv80")
        String leaderId,
    @Nullable
        @Schema(
            description =
                "True: removes the group's leader. With leaderId: 400. Omitted, null or false:"
                    + " nothing is removed. Ignored when the team has no capitaines.")
        Boolean clearLeader) {

  /** Without route nor leader: the shape this record had before API-339. */
  public RideTemplateGroupRequest(
      @Nullable String id,
      String name,
      @Nullable LocalTime time,
      @Nullable Float averageSpeed,
      @Nullable Integer maxParticipants,
      @Nullable Practice practice) {
    this(id, name, time, averageSpeed, maxParticipants, practice, null, null, null, null);
  }
}
