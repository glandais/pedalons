package fr.pedalons.api.gps;

import fr.pedalons.common.TokenUtils;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.gps.request.GpsAutoSyncRequest;
import fr.pedalons.dto.gps.request.GpsCompleteRequest;
import fr.pedalons.dto.gps.response.GpsOAuthUrlResponse;
import fr.pedalons.dto.gps.response.GpsReturnTarget;
import fr.pedalons.dto.gps.response.GpsServiceConnectionDto;
import fr.pedalons.dto.gps.response.RouteUploadResponse;
import fr.pedalons.enums.GpsConnectOrigin;
import fr.pedalons.enums.GpsConnectReturn;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.gps.GpsService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.NewCookie;
import jakarta.ws.rs.core.Response;
import java.net.URI;
import java.util.List;
import java.util.Locale;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

@Path("/api/gps")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "GPS Services", description = "GPS device integration operations")
public class GpsResource {

  /** Ties the OAuth callback to the browser that started the connection (docs/LEDGER_*.md SEC-47). */
  static final String BINDING_COOKIE = "gps_oauth";

  /** As long as the OAuth state it goes with. */
  private static final int BINDING_COOKIE_SECONDS = 600;

  @Inject GpsService gpsService;

  @ConfigProperty(name = "pedalons.auth.cookie.secure", defaultValue = "true")
  boolean cookieSecure;

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/available")
  @RolesAllowed("user")
  @Operation(
      summary = "Get available GPS services",
      description = "Get list of GPS service types configured for this domain")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "List of available GPS service types",
        content = @Content(schema = @Schema(implementation = GpsServiceType[].class)))
  })
  public Response getAvailableServices() {
    List<GpsServiceType> available = gpsService.getAvailableServices();
    return Response.ok(available).build();
  }

  @GET
  @Path("/connect/{serviceType}")
  @MemberSessionOnly
  @RolesAllowed("user")
  @Operation(
      summary = "Get OAuth authorization URL",
      description =
          "Get the OAuth authorization URL to connect a GPS service. With the WEB origin the answer"
              + " sets a cookie the callback requires: the same browser must follow the URL. With"
              + " the APP origin the callback reopens the mobile app with a code and a state, to"
              + " send to the complete operation.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Authorization URL",
        content = @Content(schema = @Schema(implementation = GpsOAuthUrlResponse.class))),
    @APIResponse(
        responseCode = "400",
        description = "Service already connected",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getConnectUrl(
      @Parameter(description = "GPS service type") @PathParam("serviceType")
          GpsServiceType serviceType,
      @Parameter(
              description =
                  "Where the OAuth callback sends the browser back to. PROFILE when absent.")
          @QueryParam("returnTo")
          @Nullable GpsConnectReturn returnTo,
      @Parameter(description = "What starts the connection. WEB when absent.") @QueryParam("origin")
          @Nullable GpsConnectOrigin origin) {
    String binding = origin == GpsConnectOrigin.APP ? null : TokenUtils.generateSecureToken();
    GpsOAuthUrlResponse response =
        gpsService.initiateOAuth(
            serviceType, returnTo != null ? returnTo : GpsConnectReturn.PROFILE, binding);
    Response.ResponseBuilder builder = Response.ok(response);
    if (binding != null) {
      builder.cookie(bindingCookie(serviceType, binding, BINDING_COOKIE_SECONDS));
    }
    return builder.build();
  }

  /**
   * Scoped to the callback of one service, so two connections started side by side do not overwrite
   * each other's. Lax: the callback is a top-level navigation coming from the provider's site.
   */
  private NewCookie bindingCookie(GpsServiceType serviceType, String value, int maxAge) {
    return new NewCookie.Builder(BINDING_COOKIE)
        .value(value)
        .path("/api/gps/callback/" + serviceType.name().toLowerCase(Locale.ROOT))
        .maxAge(maxAge)
        .httpOnly(true)
        .secure(cookieSecure)
        .sameSite(NewCookie.SameSite.LAX)
        .build();
  }

  @POST
  @Path("/complete/{serviceType}")
  @MemberSessionOnly
  @RolesAllowed("user")
  @Operation(
      operationId = "completeGpsConnection",
      summary = "Complete a connection started by the mobile app",
      description =
          "Exchanges the code the OAuth callback handed back to the app. Only the account that"
              + " started the connection, with the APP origin, can complete it.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Service connected"),
    @APIResponse(
        responseCode = "400",
        description =
            "GPS_INVALID_STATE: unknown or expired state, or started by another account or on the"
                + " site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response completeConnection(
      @Parameter(description = "GPS service type") @PathParam("serviceType")
          GpsServiceType serviceType,
      @Valid @NotNull GpsCompleteRequest request) {
    gpsService.completeFromApp(serviceType, request.code(), request.state());
    return Response.noContent().build();
  }

  @GET
  @NoScopeRequired
  @Path("/callback/{serviceType}")
  @PermitAll
  @Operation(
      summary = "OAuth callback",
      description =
          "Handles OAuth callback from GPS service and redirects to the frontend page chosen by the"
              + " returnTo of the connect call (the profile by default). A connection started by"
              + " the mobile app is not completed here: the answer is a page that reopens the app.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Page reopening the mobile app that started the connection",
        content = @Content(mediaType = MediaType.TEXT_HTML)),
    @APIResponse(responseCode = "302", description = "Redirects to frontend"),
    @APIResponse(
        responseCode = "400",
        description = "Invalid state or code",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response handleCallback(
      @Parameter(description = "GPS service type") @PathParam("serviceType")
          GpsServiceType serviceType,
      @QueryParam("code") @Nullable String code,
      @QueryParam("state") @Nullable String state,
      @QueryParam("error") @Nullable String error,
      @Parameter(hidden = true) @CookieParam(BINDING_COOKIE) @Nullable String binding) {

    // Read before the callback consumes the state; a refusal carries the state too, so it lands
    // on the page that started the connection (docs/LEDGER_*.md API-63).
    GpsReturnTarget target =
        state != null ? gpsService.findReturnTarget(state) : GpsReturnTarget.DEFAULT;

    // Handle OAuth error. The provider's value is never copied into the redirect: it arrives from
    // whoever built the link, and would add parameters to it — or make URI.create throw
    // (docs/LEDGER_*.md SEC-12, audit L8). A fixed key per case, the standard refusal kept apart.
    if (error != null) {
      String key = "access_denied".equals(error) ? "access_denied" : "provider_error";
      return failed(serviceType, target, key);
    }

    if (code == null || state == null) {
      return failed(serviceType, target, "missing_params");
    }

    if (target.origin() == GpsConnectOrigin.APP) {
      return reopenApp(GpsAppReturn.codeLink(serviceType, target.page(), code, state));
    }

    try {
      gpsService.handleCallback(serviceType, code, state, binding);
      return redirect(
          serviceType, target.page(), "gps_connected=" + serviceType.name().toLowerCase());
    } catch (Exception e) {
      return failed(serviceType, target, "connection_failed");
    }
  }

  private Response failed(GpsServiceType serviceType, GpsReturnTarget target, String errorKey) {
    return target.origin() == GpsConnectOrigin.APP
        ? reopenApp(GpsAppReturn.errorLink(serviceType, target.page(), errorKey))
        : redirect(serviceType, target.page(), "gps_error=" + errorKey);
  }

  /** The page holds an authorization code: neither cached nor sent on as a referrer. */
  private Response reopenApp(String link) {
    return Response.ok(
            GpsAppReturn.page(link, gpsService.getCallbackLanguage()),
            MediaType.TEXT_HTML_TYPE.withCharset("utf-8"))
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .header("Referrer-Policy", "no-referrer")
        .build();
  }

  private Response redirect(GpsServiceType serviceType, GpsConnectReturn returnTo, String query) {
    return Response.temporaryRedirect(
            URI.create(gpsService.getFrontendBaseUrl() + returnTo.getPath() + "?" + query))
        .cookie(bindingCookie(serviceType, "", 0))
        .build();
  }

  @DELETE
  @Path("/disconnect/{serviceType}")
  @MemberSessionOnly
  @RolesAllowed("user")
  @Operation(summary = "Disconnect GPS service", description = "Disconnect a connected GPS service")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Service disconnected"),
    @APIResponse(
        responseCode = "400",
        description = "Service not connected",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response disconnect(
      @Parameter(description = "GPS service type") @PathParam("serviceType")
          GpsServiceType serviceType) {
    gpsService.disconnect(serviceType);
    return Response.noContent().build();
  }

  @PUT
  @MemberSessionOnly
  @Path("/connections/{serviceType}/auto-sync")
  @RolesAllowed("user")
  @Operation(
      operationId = "setGpsAutoSync",
      summary = "Turn the automatic route sync on or off",
      description =
          "Turns on or off, for one connected service, the automatic sending of the routes of the"
              + " rides the user is registered in (from 7 days before the departure until a day"
              + " after it), kept in sync with their changes. Turning it off removes from the"
              + " service the upcoming routes it sent. A RECONNECT_REQUIRED state is only cleared"
              + " by connecting the service again.")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description = "Not available to an external application or a paired device",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "200",
        description = "The connection, with its new sync state",
        content = @Content(schema = @Schema(implementation = GpsServiceConnectionDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Service not connected",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public GpsServiceConnectionDto setAutoSync(
      @Parameter(description = "GPS service type") @PathParam("serviceType")
          GpsServiceType serviceType,
      @Valid GpsAutoSyncRequest request) {
    return gpsService.setAutoSync(serviceType, Boolean.TRUE.equals(request.enabled()));
  }

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Path("/upload/{serviceType}/{teamSlug}/{routeSlug}")
  @RolesAllowed("user")
  @Operation(
      summary = "Upload route to GPS service",
      description = "Upload a route to a connected GPS service")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Route uploaded",
        content = @Content(schema = @Schema(implementation = RouteUploadResponse.class))),
    @APIResponse(
        responseCode = "400",
        description = "Service not connected or upload failed",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description =
            "GPS_RECONNECT_REQUIRED: the service refuses the user's token, or (Garmin) the course"
                + " permission was withdrawn; only connecting the service again helps",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description = "GPS_RATE_LIMITED: the service asked to wait; Retry-After gives the seconds",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "503",
        description = "GPS_UPLOAD_FAILED: the service failed or refused the upload",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Route not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response uploadRoute(
      @Parameter(description = "GPS service type") @PathParam("serviceType")
          GpsServiceType serviceType,
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Route URL slug") @PathParam("routeSlug") String routeSlug) {
    RouteUploadResponse response = gpsService.uploadRoute(serviceType, teamSlug, routeSlug);
    return Response.ok(response).build();
  }
}
