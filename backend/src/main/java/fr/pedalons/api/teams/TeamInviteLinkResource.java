package fr.pedalons.api.teams;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.teams.request.CreateInviteLinkRequest;
import fr.pedalons.dto.teams.response.TeamInviteLinkDto;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.team.TeamInviteLinkService;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/**
 * A team's invitation link: read, create, revoke. Administrator-only and closed to applications, as
 * the e-mail invitations are ({@link TeamInvitationResource}).
 */
@Path("/api/teams/{teamSlug}/invite-link")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Team Invitations", description = "Invite people to a team by e-mail")
public class TeamInviteLinkResource {

  @Inject TeamInviteLinkService inviteLinkService;

  @GET
  @Operation(
      summary = "Read the team's invitation link",
      description = "Administrators only. A team without a usable link answers active=false.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The link, or none",
        content = @Content(schema = @Schema(implementation = TeamInviteLinkDto.class))),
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
  public Response getInviteLink(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug) {
    return Response.ok(inviteLinkService.get(teamSlug)).build();
  }

  @POST
  @Operation(
      summary = "Create the team's invitation link",
      description =
          "Anyone who holds the link can join the team with the Member role until it expires,"
              + " within the team's member cap. A team has one link: creating another makes the"
              + " previous one stop working at once. No e-mail is sent.")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Link created",
        content = @Content(schema = @Schema(implementation = TeamInviteLinkDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Validity out of bounds",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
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
  public Response createInviteLink(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Valid CreateInviteLinkRequest request) {
    return Response.status(Response.Status.CREATED)
        .entity(inviteLinkService.create(teamSlug, request))
        .build();
  }

  @DELETE
  @Operation(
      summary = "Revoke the team's invitation link",
      description = "Nobody can join with it any more. Members stay. Nothing to revoke is fine.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "No usable link remains"),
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
  public Response revokeInviteLink(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug) {
    inviteLinkService.revoke(teamSlug);
    return Response.noContent().build();
  }
}
