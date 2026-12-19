package fr.pedalons.api.admin;

import fr.pedalons.dto.admin.AdminAndroidBetaSignupDto;
import fr.pedalons.dto.admin.AdminAndroidBetaSignupListResponse;
import fr.pedalons.dto.admin.AndroidBetaGroupRequest;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.beta.AndroidBetaService;
import fr.pedalons.service.security.annotation.Admin;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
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

/** Follow-up of the Android beta sign-ups by the platform admin (docs/LEDGER_*.md API-299). */
@Path("/api/admin/android-beta-signups")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(
    name = "Admin - Android beta",
    description = "Follow-up of the sign-ups to the Android app's closed test")
public class AdminAndroidBetaResource {

  @Inject AndroidBetaService androidBetaService;

  @GET
  @Admin
  @Operation(
      operationId = "listAndroidBetaSignups",
      summary = "List the Android beta sign-ups",
      description = "Every domain, newest first, with their member.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Sign-ups retrieved successfully",
        content =
            @Content(schema = @Schema(implementation = AdminAndroidBetaSignupListResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Forbidden - not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listAndroidBetaSignups(
      @Parameter(description = "Page number (0-indexed)") @QueryParam("page") @DefaultValue("0")
          int page,
      @Parameter(description = "Page size") @QueryParam("size") @DefaultValue("20") int size) {
    PedalonsPage<AdminAndroidBetaSignupDto> result = androidBetaService.list(page, size);
    return Response.ok(
            new AdminAndroidBetaSignupListResponse(result.items(), result.total(), page, size))
        .build();
  }

  @PUT
  @Path("/{signupId}/group")
  @Admin
  @Operation(
      operationId = "setAndroidBetaGroup",
      summary = "Tell whether a member was added to the testers' Google group",
      description =
          "The group itself is managed by hand on Google Groups. Once ticked, the store link is"
              + " mailed to the member an hour later, unless it already was; unticking cancels it.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Recorded",
        content = @Content(schema = @Schema(implementation = AdminAndroidBetaSignupDto.class))),
    @APIResponse(
        responseCode = "403",
        description = "Forbidden - not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Sign-up not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response setAndroidBetaGroup(
      @Parameter(description = "Sign-up ID (TSID)", required = true) @PathParam("signupId")
          String signupId,
      @Valid AndroidBetaGroupRequest request) {
    return Response.ok(androidBetaService.setGroup(signupId, request.added())).build();
  }

  @POST
  @Path("/{signupId}/link")
  @Admin
  @Operation(
      operationId = "sendAndroidBetaLink",
      summary = "Mail the store link to a member now",
      description = "For the first time or again. Cancels the automatic mail still owed, if any.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Sent"),
    @APIResponse(
        responseCode = "400",
        description = "STATUS_INVALID: the member is not in the testers' group",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Forbidden - not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Sign-up not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response sendAndroidBetaLink(
      @Parameter(description = "Sign-up ID (TSID)", required = true) @PathParam("signupId")
          String signupId) {
    androidBetaService.sendLink(signupId);
    return Response.noContent().build();
  }
}
