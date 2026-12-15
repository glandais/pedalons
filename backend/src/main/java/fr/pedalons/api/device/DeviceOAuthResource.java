package fr.pedalons.api.device;

import fr.pedalons.dto.device.request.DeviceTokenRequest;
import fr.pedalons.dto.device.response.DeviceCodeResponse;
import fr.pedalons.dto.device.response.DeviceTokenResponse;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.service.device.DeviceAuthService;
import fr.pedalons.service.security.annotation.MainSiteOnly;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.RequestBody;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/**
 * OAuth 2.0 Device Code endpoints for GPS device authentication (RFC 8628).
 *
 * <p>Supports multiple device types (Karoo, Garmin, etc.) through client_id differentiation.
 *
 * <p>Flow:
 *
 * <ol>
 *   <li>POST /device → device_code + user_code + verification_uri
 *   <li>Device displays QR code with verification_uri_complete
 *   <li>User scans QR, authenticates on /karoo
 *   <li>POST /token (polling) until authorized → access_token + refresh_token
 * </ol>
 *
 * <p>A device that polls /token faster than its interval hears SLOW_DOWN and must add 5 seconds to
 * it (RFC 8628 §3.5, docs/LEDGER_*.md AUD-27).
 */
@Path("/api/device/oauth")
@Tag(name = "Device OAuth", description = "OAuth 2.0 Device Code endpoints for GPS devices")
public class DeviceOAuthResource {

  private static final String DEFAULT_CLIENT_ID = "device";

  @Inject DeviceAuthService deviceAuthService;

  @POST
  @NoScopeRequired
  @Path("/device")
  @PermitAll
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      summary = "Request device code",
      description = "Start device code flow - returns user code and verification URL")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Device code response",
        content = @Content(schema = @Schema(implementation = DeviceCodeResponse.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response device(
      @RequestBody(description = "Device auth request (optional client_id)") @Valid
          DeviceRequest request) {

    String clientId = DEFAULT_CLIENT_ID;
    if (request != null && request.clientId() != null && !request.clientId().isBlank()) {
      clientId = request.clientId();
    }

    DeviceCodeResponse response = deviceAuthService.initiateDeviceCodeFlow(clientId);
    return Response.ok(response).build();
  }

  @POST
  @Path("/complete")
  @MainSiteOnly
  @MemberSessionOnly
  @RolesAllowed("user")
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "deviceComplete",
      summary = "Complete device authorization",
      description = "Called by frontend after user authenticates via OTP")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(responseCode = "200", description = "Authorization completed"),
    @APIResponse(
        responseCode = "400",
        description = "Invalid or expired code",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "DEVICE_CODE_RATE_LIMITED — too many unknown codes lately, on this account or on the"
                + " site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response complete(@Valid CompleteRequest request) {
    deviceAuthService.completeDeviceCodeFlow(request.userCode());
    return Response.ok().build();
  }

  @POST
  @Path("/deny")
  @MainSiteOnly
  @MemberSessionOnly
  @RolesAllowed("user")
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "deviceDeny",
      summary = "Deny device authorization",
      description =
          "The signed-in user refuses to pair the device showing this code: the code expires at"
              + " once, and the device polling /token is told TOKEN_EXPIRED")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(responseCode = "200", description = "Code expired"),
    @APIResponse(
        responseCode = "400",
        description = "Invalid or expired code",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "DEVICE_CODE_RATE_LIMITED — too many unknown codes lately, on this account or on the"
                + " site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response deny(@Valid DenyRequest request) {
    deviceAuthService.denyDeviceCodeFlow(request.userCode());
    return Response.ok().build();
  }

  @POST
  @NoScopeRequired
  @Path("/token")
  @PermitAll
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "deviceToken",
      summary = "Exchange code for tokens",
      description =
          "Exchange device code or refresh token for access tokens. "
              + "Returns AUTHORIZATION_PENDING while waiting for the user, and SLOW_DOWN when"
              + " the device polls faster than its interval, which then grows by 5 seconds"
              + " (RFC 8628 §3.5).")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Token response",
        content = @Content(schema = @Schema(implementation = DeviceTokenResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "AUTHORIZATION_PENDING: not approved yet, poll again after the interval; SLOW_DOWN:"
                + " polled faster than the interval, which grew by 5 seconds for this code;"
                + " TOKEN_EXPIRED: the code expired or was refused, start over; TOKEN_INVALID:"
                + " unknown code",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response token(@Valid DeviceTokenRequest request) {
    DeviceTokenResponse response;

    switch (request.grantType()) {
      case DeviceTokenRequest.DEVICE_CODE_GRANT -> {
        if (request.deviceCode() == null || request.deviceCode().isBlank()) {
          return Response.status(Response.Status.BAD_REQUEST)
              .entity(ErrorResponse.badRequest())
              .build();
        }
        response = deviceAuthService.exchangeDeviceCode(request.deviceCode());
      }
      case DeviceTokenRequest.REFRESH_TOKEN_GRANT -> {
        if (request.refreshToken() == null || request.refreshToken().isBlank()) {
          return Response.status(Response.Status.BAD_REQUEST)
              .entity(ErrorResponse.badRequest())
              .build();
        }
        response = deviceAuthService.refreshToken(request.refreshToken());
      }
      default -> {
        return Response.status(Response.Status.BAD_REQUEST)
            .entity(ErrorResponse.badRequest())
            .build();
      }
    }

    return Response.ok(response).build();
  }

  @GET
  @NoScopeRequired
  @Path("/verify")
  @PermitAll
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      summary = "Check user code validity",
      description = "Frontend uses this to verify user code before showing auth flow")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Code is valid",
        content = @Content(schema = @Schema(implementation = VerifyResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Code not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description = "DEVICE_CODE_RATE_LIMITED — too many unknown codes lately on the site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response verify(@QueryParam("code") String userCode) {
    if (userCode == null || userCode.isBlank()) {
      return Response.status(Response.Status.NOT_FOUND).entity(ErrorResponse.notFound()).build();
    }

    var pending = deviceAuthService.findPendingUserCode(userCode);
    if (pending.isEmpty()) {
      return Response.status(Response.Status.NOT_FOUND).entity(ErrorResponse.notFound()).build();
    }

    return Response.ok(
            new VerifyResponse(
                userCode.toUpperCase(),
                pending.get().authorized(),
                pending.get().clientId(),
                pending.get().requestedAt()))
        .build();
  }

  @Schema(description = "Device auth request")
  @ValidateSchema
  public record DeviceRequest(
      @Schema(description = "Client ID (e.g., 'karoo', 'garmin')") String clientId) {}

  @Schema(description = "Complete device authorization request")
  @ValidateSchema
  public record CompleteRequest(
      @Schema(description = "User code from device display", required = true) String userCode,
      /**
       * The user pressed « Autoriser » on a screen that showed the code (docs/LEDGER_*.md SEC-2,
       * audit H3). Required, and required true: a client that still approved on its own, the
       * moment a link opened, sends nothing here and is refused instead of pairing a stranger's
       * device.
       */
      @Schema(
              description =
                  "Must be true: the user explicitly confirmed, on a screen showing the code",
              required = true)
          @NotNull
          @AssertTrue
          Boolean confirmed) {}

  @Schema(description = "Deny device authorization request")
  @ValidateSchema
  public record DenyRequest(
      @Schema(description = "User code from device display", required = true) String userCode) {}

  @Schema(description = "User code verification response")
  @ValidateSchema
  public record VerifyResponse(
      @Schema(description = "User code", required = true) String userCode,
      @Schema(description = "Whether authorization is already completed") boolean authorized,
      @Schema(
              description =
                  "Which kind of device asks (e.g. 'karoo', 'garmin'), to name it on the"
                      + " confirmation screen",
              required = true)
          String clientId,
      @Schema(
              description =
                  "When the device asked for the code: a code the user did not request themselves"
                      + " a moment ago stands out",
              required = true)
          Instant requestedAt) {}
}
