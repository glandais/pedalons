package fr.pedalons.dto.ridetemplates.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ridetemplate.RideTemplateGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.Practice;
import fr.pedalons.service.ridetemplate.RideTemplateGroupLinks;
import java.time.LocalTime;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Ride template group information")
@ValidateSchema
public record RideTemplateGroupDto(
    @Schema(description = "Group ID (TSID)", required = true) String id,
    @Schema(description = "Group name", required = true) String name,
    @Nullable LocalTime time,
    @Nullable @Schema(description = "Average speed in km/h") Float averageSpeed,
    @Nullable
        @Schema(
            description =
                "Maximum participants. Null when the team does not manage group sizes"
                    + " (TeamDetailDto.enableGroupCapacity).")
        Integer maxParticipants,
    @Schema(description = "Sort order", required = true) int sortOrder,
    @Nullable
        @Schema(description = "What the group rides, when the organiser said so; absent otherwise.")
        Practice practice,
    @Nullable
        @Schema(
            description =
                "Slug of the route the group keeps, copied onto the rides created from the"
                    + " template. Null: none, or it can no longer be used (routeUnavailable).")
        String routeSlug,
    @Nullable
        @Schema(
            description =
                "The member the group keeps as its leader. Null: none — render nothing, never the"
                    + " template's creator —, or they left the team (leaderUnavailable), or the"
                    + " team has no capitaines (TeamDetailDto.enableGroupLeader).")
        PublicUserDto leader,
    @Schema(
            description =
                "A route is stored but cannot be used: deleted, or TEAM while the template is not.",
            required = true)
        boolean routeUnavailable,
    @Schema(
            description =
                "A leader is stored but is no longer a member of the team. False when the team has"
                    + " no capitaines.",
            required = true)
        boolean leaderUnavailable) {

  public static RideTemplateGroupDto from(
      RideTemplateGroup group, RideTemplateGroupLinks.Links links) {
    Route route = links.route(group);
    User leader = links.leader(group);
    return new RideTemplateGroupDto(
        TsidUtils.toString(group.getId()),
        group.getName(),
        group.getTime(),
        group.getAverageSpeed(),
        group.effectiveMaxParticipants(),
        group.getSortOrder(),
        group.getPractice(),
        route == null ? null : route.getSlug(),
        leader == null ? null : PublicUserDto.from(leader),
        links.routeUnavailable(group),
        links.leaderUnavailable(group));
  }
}
