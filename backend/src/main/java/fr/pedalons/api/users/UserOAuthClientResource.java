package fr.pedalons.api.users;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.oauth.OAuthClientDto;
import fr.pedalons.dto.oauth.OAuthClientListResponse;
import fr.pedalons.dto.oauth.OAuthClientRequest;
import fr.pedalons.service.oauth.OAuthClientService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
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

/**
 * The applications the current member declares for the OAuth flow (docs/LEDGER_*.md API-201). Every
 * method is {@code @MemberSessionOnly}: an application declares, lists and deletes no other.
 */
@Path("/api/users/me/oauth-clients")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(
    name = "OAuth applications",
    description = "Applications the current user declared for the OAuth flow")
public class UserOAuthClientResource {

  @Inject OAuthClientService oauthClientService;

  @GET
  @MemberSessionOnly
  @Operation(
      operationId = "listMyOAuthClients",
      summary = "List the applications I declared",
      description =
          "Newest first, with the limits that apply and the OpenID Connect discovery address of"
              + " this site.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The applications",
        content = @Content(schema = @Schema(implementation = OAuthClientListResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "A delegated token (an application, a device) cannot manage applications",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listMyOAuthClients() {
    return Response.ok(oauthClientService.listMine())
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @POST
  @MemberSessionOnly
  @Operation(
      operationId = "createMyOAuthClient",
      summary = "Declare an application",
      description =
          "Generates its client_id. Ten applications per account at most, one to five return"
              + " addresses each (https, http://127.0.0.1 or http://[::1], or a private scheme"
              + " named after a reversed domain), compared exactly at authorization.")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Declared",
        content = @Content(schema = @Schema(implementation = OAuthClientDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "VALIDATION, OAUTH_REDIRECT_URI_INVALID, OAUTH_CLIENT_NAME_INVALID or"
                + " CONTENT_REJECTED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "A delegated token cannot manage applications",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "OAUTH_CLIENT_LIMIT_REACHED: ten applications already",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response createMyOAuthClient(@Valid OAuthClientRequest request) {
    return Response.status(Response.Status.CREATED)
        .entity(oauthClientService.create(request))
        .build();
  }

  @PUT
  @Path("/{oauthClientId}")
  @MemberSessionOnly
  @Operation(
      operationId = "updateMyOAuthClient",
      summary = "Change an application's name or return addresses",
      description =
          "The client_id never changes. Accesses already given stay; a code waiting for a removed"
              + " address fails at the exchange.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Updated",
        content = @Content(schema = @Schema(implementation = OAuthClientDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "VALIDATION, OAUTH_REDIRECT_URI_INVALID, OAUTH_CLIENT_NAME_INVALID or"
                + " CONTENT_REJECTED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "A delegated token cannot manage applications",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such application on this account",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response updateMyOAuthClient(
      @Parameter(description = "Application ID (TSID), not its client_id", required = true)
          @PathParam("oauthClientId")
          String oauthClientId,
      @Valid OAuthClientRequest request) {
    return Response.ok(oauthClientService.update(toId(oauthClientId), request)).build();
  }

  @DELETE
  @Path("/{oauthClientId}")
  @MemberSessionOnly
  @Operation(
      operationId = "deleteMyOAuthClient",
      summary = "Delete an application",
      description =
          "Ends every access it opened and deletes the codes it issued, at once. Its client_id"
              + " is never reused.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Deleted"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "A delegated token cannot manage applications",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such application on this account",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response deleteMyOAuthClient(
      @Parameter(description = "Application ID (TSID), not its client_id", required = true)
          @PathParam("oauthClientId")
          String oauthClientId) {
    oauthClientService.delete(toId(oauthClientId));
    return Response.noContent().build();
  }

  /** A malformed TSID is a 404, like any identifier that leads nowhere. */
  private static Long toId(String tsid) {
    try {
      return TsidUtils.toLong(tsid);
    } catch (IllegalArgumentException e) {
      throw new NotFoundException();
    }
  }
}
