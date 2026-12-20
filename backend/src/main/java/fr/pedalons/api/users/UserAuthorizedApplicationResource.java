package fr.pedalons.api.users;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.oauth.AuthorizedApplicationDto;
import fr.pedalons.service.oauth.OAuthConsentService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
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

/**
 * The applications the current member authorized, and the withdrawal of their access (docs/LEDGER_*.md
 * API-270). Every method is {@code @MemberSessionOnly}: an application never lists, nor withdraws,
 * the accesses of the account.
 */
@Path("/api/users/me/authorized-applications")
@Produces(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(
    name = "OAuth applications",
    description = "Applications the current user declared for the OAuth flow")
public class UserAuthorizedApplicationResource {

  @Inject OAuthConsentService oauthConsentService;

  @GET
  @MemberSessionOnly
  @Operation(
      operationId = "listMyAuthorizedApplications",
      summary = "List the applications I authorized",
      description =
          "One line per application the user gave a consent or holds a live access to, most"
              + " recently used first, with what they accepted. Never who owns the application.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The applications",
        content =
            @Content(
                schema =
                    @Schema(
                        type = org.eclipse.microprofile.openapi.annotations.enums.SchemaType.ARRAY,
                        implementation = AuthorizedApplicationDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "An application's or a device's token cannot list the accesses",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listMyAuthorizedApplications() {
    return Response.ok(oauthConsentService.listMine())
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @DELETE
  @MemberSessionOnly
  @Operation(
      operationId = "revokeMyAuthorizedApplicationByClientId",
      summary = "Withdraw an application's access, by client_id in the query",
      description =
          "As revokeMyAuthorizedApplication, for a client_id that does not fit in a path: the URL"
              + " of an application described by a metadata document.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Withdrawn"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "An application's or a device's token cannot withdraw an access",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "The user gave this application neither a consent nor a live access",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response revokeMyAuthorizedApplicationByClientId(
      @Parameter(description = "The application's public client_id", required = true)
          @QueryParam("clientId")
          @NotBlank
          @Size(max = 300)
          String clientId) {
    oauthConsentService.revokeMine(clientId.trim());
    return Response.noContent().build();
  }

  @DELETE
  @Path("/{clientId}")
  @MemberSessionOnly
  @Operation(
      operationId = "revokeMyAuthorizedApplication",
      summary = "Withdraw an application's access",
      description =
          "Forgets the user's consent, ends every access of theirs to this application and deletes"
              + " the codes still pending, at once. The application must ask again.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Withdrawn"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "An application's or a device's token cannot withdraw an access",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "The user gave this application neither a consent nor a live access",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response revokeMyAuthorizedApplication(
      @Parameter(description = "The application's public client_id", required = true)
          @PathParam("clientId")
          String clientId) {
    oauthConsentService.revokeMine(clientId.trim());
    return Response.noContent().build();
  }
}
