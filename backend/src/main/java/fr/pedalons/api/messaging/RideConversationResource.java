package fr.pedalons.api.messaging;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.messaging.request.RideConversationRequest;
import fr.pedalons.dto.messaging.response.ConversationDto;
import fr.pedalons.dto.messaging.response.RideConversationsDto;
import fr.pedalons.service.messaging.ConversationService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

@Path("/api/teams/{teamSlug}/rides/{rideSlug}/conversations")
@RolesAllowed("user")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Messaging", description = "Conversations and messages; member sessions only")
public class RideConversationResource {

  @Inject ConversationService conversationService;

  @GET
  @MemberSessionOnly
  @Operation(
      operationId = "getRideConversations",
      summary = "The conversations of a ride",
      description = "Its discussion, open to the whole team, and the channel of each of its groups")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The conversations of a ride",
        content = @Content(schema = @Schema(implementation = RideConversationsDto.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such ride, not a member of its team, or a team without messaging",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getRideConversations(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug) {
    return Response.ok(conversationService.ofRide(teamSlug, rideSlug))
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @POST
  @MemberSessionOnly
  @Operation(
      operationId = "openRideConversation",
      summary = "Open a conversation of a ride",
      description =
          "The discussion of the ride, by anyone in the team, or the channel of a group, by its"
              + " captain or an organizer. Already open, it is returned as it is")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Open a conversation of a ride",
        content = @Content(schema = @Schema(implementation = ConversationDto.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not allowed to open it, or the ride has been over for 30 days",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such ride, not a member of its team, or a team without messaging",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response openRideConversation(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Valid RideConversationRequest request) {
    return Response.ok(conversationService.open(teamSlug, rideSlug, request.groupId())).build();
  }
}
