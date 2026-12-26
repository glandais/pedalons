package fr.pedalons.api.teams;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.teams.request.CreateJoinRequestRequest;
import fr.pedalons.dto.teams.response.JoinRequestDto;
import fr.pedalons.dto.teams.response.JoinRequestListResponse;
import fr.pedalons.dto.teams.response.MemberDto;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.team.TeamJoinRequestService;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.headers.Header;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

/**
 * Requests to join a visible team that is not open to free joining (docs/LEDGER_*.md API-341).
 * Personal data: closed to applications and paired devices, as the invitation link is.
 */
@Path("/api/teams/{teamSlug}/join-requests")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Team Join Requests", description = "Ask to join a team, and answer")
public class TeamJoinRequestResource {

  @Inject TeamJoinRequestService joinRequestService;

  @POST
  @Operation(
      operationId = "requestToJoin",
      summary = "Ask to join a team",
      description =
          "For a visible team that is not open to free joining. The team's administrators are"
              + " notified. Asking again while a request is pending returns it. A private team"
              + " answers a non-member as an unknown one. Since 23.3.0.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The pending request",
        content = @Content(schema = @Schema(implementation = JoinRequestDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Message too long or refused",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description =
            "ALREADY_MEMBER, TEAM_JOIN_REQUEST_NOT_NEEDED (the team is open) or"
                + " TEAM_JOIN_REQUEST_TOO_SOON (refused recently)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description = "TEAM_JOIN_REQUEST_RATE_LIMITED: too many requests sent today",
        headers =
            @Header(
                name = "Retry-After",
                description = "Seconds to wait before retrying",
                schema = @Schema(type = SchemaType.INTEGER)),
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  @MemberSessionOnly
  public Response requestToJoin(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Valid @Nullable CreateJoinRequestRequest request) {
    return Response.ok(joinRequestService.request(teamSlug, request)).build();
  }

  @DELETE
  @Path("/mine")
  @Operation(
      operationId = "withdrawJoinRequest",
      summary = "Withdraw my request to join",
      description = "Nothing pending is fine. Since 23.3.0.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "No pending request remains"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  @MemberSessionOnly
  public Response withdrawJoinRequest(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug) {
    joinRequestService.withdraw(teamSlug);
    return Response.noContent().build();
  }

  @GET
  @Operation(
      operationId = "listJoinRequests",
      summary = "List the pending requests to join",
      description = "Administrators only, oldest first. Since 23.3.0.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Pending requests",
        content = @Content(schema = @Schema(implementation = JoinRequestListResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not a team administrator",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  @MemberSessionOnly
  public Response listJoinRequests(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Page number") @QueryParam("page") @DefaultValue("0") int page,
      @Parameter(description = "Page size, at most 100") @QueryParam("size") @DefaultValue("50")
          int size) {
    return Response.ok(joinRequestService.list(teamSlug, page, size)).build();
  }

  @POST
  @Path("/{requestId}/accept")
  @Operation(
      operationId = "acceptJoinRequest",
      summary = "Accept a request to join",
      description =
          "Administrators only. The person becomes a member and is notified. A full team leaves the"
              + " request pending. Since 23.3.0.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The membership",
        content = @Content(schema = @Schema(implementation = MemberDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not a team administrator",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "TEAM_JOIN_REQUEST_CLOSED or TEAM_MEMBER_LIMIT_REACHED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  @MemberSessionOnly
  public Response acceptJoinRequest(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Request ID") @PathParam("requestId") String requestId) {
    return Response.ok(joinRequestService.accept(teamSlug, requestId)).build();
  }

  @POST
  @Path("/{requestId}/decline")
  @Operation(
      operationId = "declineJoinRequest",
      summary = "Decline a request to join",
      description =
          "Administrators only. The person is told, without the name of who decided. Since 23.3.0.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Declined"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not a team administrator",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "TEAM_JOIN_REQUEST_CLOSED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  @MemberSessionOnly
  public Response declineJoinRequest(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Request ID") @PathParam("requestId") String requestId) {
    joinRequestService.decline(teamSlug, requestId);
    return Response.noContent().build();
  }
}
