package fr.pedalons.api.admin;

import fr.pedalons.dto.admin.AdminOAuthClientDto;
import fr.pedalons.dto.admin.AdminOAuthClientListResponse;
import fr.pedalons.dto.admin.AdminUnregisteredOAuthClientDto;
import fr.pedalons.dto.admin.AdminUnregisteredOAuthClientListResponse;
import fr.pedalons.dto.admin.AdminUnregisteredOAuthClientRevokeRequest;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.admin.AdminOAuthClientService;
import fr.pedalons.service.security.annotation.Admin;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

/** Moderation of the declared OAuth applications by the platform admin (docs/LEDGER_*.md API-201). */
@Path("/api/admin/oauth-clients")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(
    name = "Admin - OAuth applications",
    description = "Platform admin OAuth application moderation")
public class AdminOAuthClientResource {

  @Inject AdminOAuthClientService adminOAuthClientService;

  @GET
  @Admin
  @Operation(
      operationId = "listAdminOAuthClients",
      summary = "List the declared OAuth applications",
      description = "Every domain or one, newest first, with their owner.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Applications retrieved successfully",
        content = @Content(schema = @Schema(implementation = AdminOAuthClientListResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Forbidden - not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listAdminOAuthClients(
      @Parameter(description = "Filter by domain ID") @QueryParam("domainId")
          @Nullable String domainId,
      @Parameter(description = "Search by name, client_id or owner e-mail") @QueryParam("search")
          @Nullable String search,
      @Parameter(description = "Page number (0-indexed)") @QueryParam("page") @DefaultValue("0")
          int page,
      @Parameter(description = "Page size (100 at most)") @QueryParam("size") @DefaultValue("20")
          int size) {
    PedalonsPage<AdminOAuthClientDto> result =
        adminOAuthClientService.list(domainId, search, page, size);
    return Response.ok(new AdminOAuthClientListResponse(result.items(), result.total(), page, size))
        .build();
  }

  @DELETE
  @Path("/{oauthClientId}")
  @Admin
  @Operation(
      operationId = "deleteAdminOAuthClient",
      summary = "Delete a declared OAuth application",
      description =
          "Ends every access it opened and deletes its codes, at once. The owner is not told.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Deleted"),
    @APIResponse(
        responseCode = "403",
        description = "Forbidden - not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Application not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response deleteAdminOAuthClient(
      @Parameter(description = "Application ID (TSID), not its client_id", required = true)
          @PathParam("oauthClientId")
          String oauthClientId) {
    adminOAuthClientService.delete(oauthClientId);
    return Response.noContent().build();
  }

  @GET
  @Path("/unregistered")
  @Admin
  @Operation(
      operationId = "listAdminUnregisteredOAuthClients",
      summary = "List the OAuth applications in no table",
      description =
          "The platform's own clients and those described by a document, with a live access, per"
              + " domain. They have no owner: their accesses can only be cut.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Applications retrieved successfully",
        content =
            @Content(
                schema = @Schema(implementation = AdminUnregisteredOAuthClientListResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Forbidden - not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listAdminUnregisteredOAuthClients(
      @Parameter(description = "Filter by domain ID") @QueryParam("domainId")
          @Nullable String domainId,
      @Parameter(description = "Page number (0-indexed)") @QueryParam("page") @DefaultValue("0")
          int page,
      @Parameter(description = "Page size (100 at most)") @QueryParam("size") @DefaultValue("20")
          int size) {
    PedalonsPage<AdminUnregisteredOAuthClientDto> result =
        adminOAuthClientService.listUnregistered(domainId, page, size);
    return Response.ok(
            new AdminUnregisteredOAuthClientListResponse(
                result.items(), result.total(), page, size))
        .build();
  }

  @POST
  @Path("/unregistered/revoke")
  @Admin
  @Operation(
      operationId = "revokeAdminUnregisteredOAuthClient",
      summary = "Cut every access to an OAuth application in no table",
      description =
          "In one domain: ends every access it opened and deletes its pending codes, at once.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Cut"),
    @APIResponse(
        responseCode = "403",
        description = "Forbidden - not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Not an application in no table",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response revokeAdminUnregisteredOAuthClient(
      @Valid AdminUnregisteredOAuthClientRevokeRequest request) {
    adminOAuthClientService.revokeUnregistered(request.domainId(), request.clientId());
    return Response.noContent().build();
  }
}
