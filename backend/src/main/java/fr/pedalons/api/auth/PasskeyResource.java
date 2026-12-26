package fr.pedalons.api.auth;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.dto.auth.request.PasskeyAuthenticationRequest;
import fr.pedalons.dto.auth.response.AuthResponse;
import fr.pedalons.dto.auth.response.AuthResult;
import fr.pedalons.dto.auth.response.PasskeyDto;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.auth.AuthService;
import fr.pedalons.service.auth.PasskeyService;
import fr.pedalons.service.auth.RefreshTokenCookieFactory;
import fr.pedalons.service.security.annotation.MainSiteOnly;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import java.util.Map;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

@Path("/api/auth/passkeys")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Passkeys", description = "WebAuthn passkey management")
public class PasskeyResource {

  @Inject PasskeyService passkeyService;
  @Inject AuthService authService;
  @Inject RefreshTokenCookieFactory refreshTokenCookies;

  @GET
  @Path("/registration-options")
  @MainSiteOnly
  @MemberSessionOnly
  @RolesAllowed("user")
  @Operation(
      summary = "Get registration options",
      description = "Get WebAuthn options for registering a new passkey")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(responseCode = "200", description = "Registration options"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getRegistrationOptions() {
    Map<String, Object> options = passkeyService.generateRegistrationOptions();
    return Response.ok(options).build();
  }

  @POST
  @Path("/register")
  @MainSiteOnly
  @MemberSessionOnly
  @RolesAllowed("user")
  @Operation(
      summary = "Register passkey",
      description = "Verify and register a new passkey for the current user")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "200",
        description = "Passkey registered",
        content = @Content(schema = @Schema(implementation = PasskeyDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid registration response",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response registerPasskey(
      Map<String, Object> response, @QueryParam("deviceName") @Nullable String deviceName) {
    PasskeyDto passkey = passkeyService.verifyRegistration(response, deviceName);
    return Response.ok(passkey).build();
  }

  @POST
  @NoScopeRequired
  @Path("/authentication-options")
  @MainSiteOnly
  @PermitAll
  @Operation(
      summary = "Get authentication options",
      description = "Get WebAuthn options for authenticating with a passkey")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(responseCode = "200", description = "Authentication options")
  })
  public Response getAuthenticationOptions(@Valid @Nullable PasskeyAuthenticationRequest request) {
    // The request is still accepted, never read (docs/LEDGER_*.md SEC-64).
    Map<String, Object> options = passkeyService.generateAuthenticationOptions();
    return Response.ok(options).build();
  }

  @POST
  @NoScopeRequired
  @Path("/authenticate")
  @MainSiteOnly
  @PermitAll
  @Operation(summary = "Authenticate with passkey", description = "Authenticate using a passkey")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Authentication successful",
        content = @Content(schema = @Schema(implementation = AuthResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Authentication failed",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response authenticate(
      Map<String, Object> response,
      @Context HttpHeaders headers,
      @HeaderParam("X-Forwarded-For") @Nullable String forwardedFor,
      @HeaderParam("X-Real-IP") @Nullable String realIp) {
    String userAgent = headers.getHeaderString(HttpHeaders.USER_AGENT);
    String ipAddress = getClientIp(forwardedFor, realIp);

    AuthResult result = authService.authenticateWithPasskey(response, userAgent, ipAddress);
    authService.endReplacedSession(refreshTokenCookies.readToken(headers));
    return refreshTokenCookies.signedIn(result, headers);
  }

  @GET
  @MemberSessionOnly
  @RolesAllowed("user")
  @Operation(
      summary = "List passkeys",
      description = "List all passkeys registered for the current user")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description = "Not available to an external application or a paired device",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "200",
        description = "List of passkeys",
        content = @Content(schema = @Schema(implementation = PasskeyDto[].class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listPasskeys() {
    List<PasskeyDto> passkeys = passkeyService.listPasskeys();
    return Response.ok(passkeys).build();
  }

  @DELETE
  @Path("/{id}")
  @MemberSessionOnly
  @RolesAllowed("user")
  @Operation(summary = "Delete passkey", description = "Delete a passkey")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Passkey deleted"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Passkey not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response deletePasskey(@PathParam("id") String id) {
    passkeyService.deletePasskey(TsidUtils.toLong(id));
    return Response.noContent().build();
  }

  private String getClientIp(@Nullable String forwardedFor, @Nullable String realIp) {
    if (forwardedFor != null && !forwardedFor.isBlank()) {
      return forwardedFor.split(",")[0].trim();
    }
    if (realIp != null && !realIp.isBlank()) {
      return realIp;
    }
    return "unknown";
  }
}
