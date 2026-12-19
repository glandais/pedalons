package fr.pedalons.api.users;

import fr.pedalons.dto.beta.AndroidBetaDto;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.beta.AndroidBetaService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/** The current member and the Android app's closed test on Google Play (docs/LEDGER_*.md API-299). */
@Path("/api/users/me/android-beta")
@Produces(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(name = "Android beta", description = "Closed test of the Android app on Google Play")
public class UserAndroidBetaResource {

  @Inject AndroidBetaService androidBetaService;

  @GET
  @MemberSessionOnly
  @Operation(
      operationId = "getMyAndroidBeta",
      summary = "Whether I asked to join the Android app's closed test")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The current user's state",
        content = @Content(schema = @Schema(implementation = AndroidBetaDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "An application's or a device's token cannot read it",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getMyAndroidBeta() {
    return Response.ok(androidBetaService.mine())
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @POST
  @MemberSessionOnly
  @Operation(
      operationId = "joinAndroidBeta",
      summary = "Ask to join the Android app's closed test",
      description =
          "The Pédalons team adds the account's address to the testers' Google group by hand; the"
              + " Play Store link follows by e-mail. Asking again has no effect.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Signed up, now or before",
        content = @Content(schema = @Schema(implementation = AndroidBetaDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "An application's or a device's token cannot sign the account up",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response joinAndroidBeta() {
    return Response.ok(androidBetaService.signUp()).build();
  }
}
