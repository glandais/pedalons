package fr.pedalons.api.auth;

import fr.pedalons.dto.auth.central.CentralSignInAuthorizeRequest;
import fr.pedalons.dto.auth.central.CentralSignInRedirectDto;
import fr.pedalons.dto.auth.central.CentralSignInRequestDto;
import fr.pedalons.dto.auth.response.CentralContinuationDto;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.auth.CentralSignInCookie;
import fr.pedalons.service.auth.CentralSignInService;
import fr.pedalons.service.auth.RefreshTokenCookieFactory;
import fr.pedalons.service.security.annotation.MainSiteOnly;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.CookieParam;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.Cookie;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.NewCookie;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

/**
 * Signing in on a team's own domain (a {@code DomainAlias}) through the main site: {@code start}
 * and {@code callback} are navigations served on the alias, {@code authorize} is served on the main
 * site (docs/LEDGER_*.md API-269, WEB-317).
 */
@Path("/api/auth/central")
@Tag(name = "Authentication")
public class CentralSignInResource {

  private static final String REFRESH_TOKEN_COOKIE = RefreshTokenCookieFactory.REFRESH_TOKEN_COOKIE;

  /** Ten minutes to sign in on the main site and come back. */
  private static final int BINDING_COOKIE_SECONDS = 600;

  @Inject CentralSignInService centralSignInService;
  @Inject RefreshTokenCookieFactory refreshTokenCookies;

  @ConfigProperty(name = "pedalons.auth.cookie.secure", defaultValue = "true")
  boolean cookieSecure;

  @GET
  @NoScopeRequired
  @Path("/start")
  @PermitAll
  @Operation(
      operationId = "startCentralSignIn",
      summary = "Start signing in on a team's own domain",
      description =
          "On a team's own domain (an alias): sets a short cookie binding this browser to the"
              + " sign-in, and sends it to the main site's sign-in screen, which hands a code back"
              + " to /api/auth/central/callback. A navigation, never an API call. On the main site:"
              + " sends the browser to its sign-in page.")
  @APIResponses(
      @APIResponse(responseCode = "302", description = "To the main site's sign-in screen"))
  public Response start(
      @QueryParam("next") @Nullable String next, @QueryParam("mode") @Nullable String mode) {
    CentralSignInService.Start start = centralSignInService.start(next, mode);
    Response.ResponseBuilder builder =
        Response.status(Response.Status.FOUND)
            .location(start.location())
            .header(HttpHeaders.CACHE_CONTROL, "no-store");
    if (start.cookieValue() != null) {
      builder.cookie(bindingCookie(start.cookieValue(), BINDING_COOKIE_SECONDS));
    }
    return builder.build();
  }

  @GET
  @NoScopeRequired
  @Path("/authorize")
  @PermitAll
  @MainSiteOnly
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "centralSignInRequest",
      summary = "Read a team site's sign-in request",
      description =
          "Called by the main site's sign-in screen with the parameters /api/auth/central/start put"
              + " on it: which team site asks, and where « Annuler » goes. Anonymous: the screen"
              + " shows it before anyone signs in. Refused on a team's own domain"
              + " (SIGN_IN_ON_MAIN_SITE).")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "What to show",
        content = @Content(schema = @Schema(implementation = CentralSignInRequestDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "CENTRAL_SIGN_IN_INVALID",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "SIGN_IN_ON_MAIN_SITE",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response describe(
      @QueryParam("client_id") @Nullable String clientId,
      @QueryParam("state") @Nullable String state,
      @QueryParam("code_challenge") @Nullable String codeChallenge,
      @QueryParam("code_challenge_method") @Nullable String codeChallengeMethod) {
    return Response.ok(
            centralSignInService.describe(clientId, state, codeChallenge, codeChallengeMethod))
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .build();
  }

  @GET
  @NoScopeRequired
  @Path("/restart")
  @PermitAll
  @MainSiteOnly
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "restartOnTeamSite",
      summary = "Where to start again on the team site a dead e-mailed link came from",
      description =
          "Called by the page of an e-mailed link (activation, password reset) that no longer works"
              + " — expired, already used or invalid — with the link's site parameter: the team"
              + " site's name and the URL of its /api/auth/central/start, at the site's root, in"
              + " the given mode (register or forgot). 404 when the link named no site or the site"
              + " is no longer usable. Anonymous. Refused on a team's own domain"
              + " (SIGN_IN_ON_MAIN_SITE).")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Where to start again",
        content = @Content(schema = @Schema(implementation = CentralContinuationDto.class))),
    @APIResponse(responseCode = "404", description = "No team site to go back to"),
    @APIResponse(
        responseCode = "403",
        description = "SIGN_IN_ON_MAIN_SITE",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response restart(
      @QueryParam("site") @Nullable String site, @QueryParam("mode") @Nullable String mode) {
    return centralSignInService
        .restart(site, mode)
        .map(Response::ok)
        .orElseGet(() -> Response.status(Response.Status.NOT_FOUND))
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .build();
  }

  @POST
  @Path("/authorize")
  @RolesAllowed("user")
  @MemberSessionOnly
  @MainSiteOnly
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "authorizeCentralSignIn",
      summary = "Sign a team site in as the current member",
      description =
          "The member confirmed on the main site: mints a two-minute, single-use code for the team"
              + " site's callback and answers where to send the browser. Only the member's own"
              + " session of the site may call it, never an application's or a device's token."
              + " Refused on a team's own domain (SIGN_IN_ON_MAIN_SITE).")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Where to send the browser",
        content = @Content(schema = @Schema(implementation = CentralSignInRedirectDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "CENTRAL_SIGN_IN_INVALID",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "SIGN_IN_ON_MAIN_SITE, or a delegated token",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response authorize(@Valid CentralSignInAuthorizeRequest request) {
    return Response.ok(centralSignInService.authorize(request))
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .build();
  }

  @GET
  @NoScopeRequired
  @Path("/callback")
  @PermitAll
  @Operation(
      operationId = "completeCentralSignIn",
      summary = "Finish signing in on a team's own domain",
      description =
          "Where the main site sends the browser back with a code. Exchanges it here, inside the"
              + " server, against the cookie /api/auth/central/start set in this browser, then"
              + " opens a session of this site and sends the browser back to the page it came"
              + " from. A navigation, never an API call. Any failure sends the browser to the"
              + " sign-in page with signin_error.")
  @APIResponses(
      @APIResponse(
          responseCode = "302",
          description =
              "To the page signing in started from, or to the sign-in page with"
                  + " signin_error=expired|failed"))
  public Response callback(
      @QueryParam("code") @Nullable String code,
      @QueryParam("state") @Nullable String state,
      @QueryParam("iss") @Nullable String iss,
      @QueryParam("error") @Nullable String error,
      @Context HttpHeaders headers,
      @CookieParam(REFRESH_TOKEN_COOKIE) @Nullable String currentRefreshToken,
      @HeaderParam("X-Forwarded-For") @Nullable String forwardedFor,
      @HeaderParam("X-Real-IP") @Nullable String realIp) {
    // Read under its own name only: the plain name, when Secure is on, would reopen the cookie to
    // a neighbouring sub-domain (docs/LEDGER_*.md API-269).
    Cookie binding = headers.getCookies().get(CentralSignInCookie.name(cookieSecure));
    CentralSignInService.Completion completion =
        centralSignInService.complete(
            code,
            state,
            iss,
            error,
            binding == null ? null : binding.getValue(),
            currentRefreshToken,
            headers.getHeaderString(HttpHeaders.USER_AGENT),
            ClientIps.of(forwardedFor, realIp));
    Response.ResponseBuilder builder =
        Response.status(Response.Status.FOUND)
            .location(completion.location())
            .header(HttpHeaders.CACHE_CONTROL, "no-store")
            .cookie(bindingCookie("", 0));
    if (completion.refreshToken() != null) {
      builder.cookie(refreshTokenCookies.issue(completion.refreshToken()));
    }
    return builder.build();
  }

  /**
   * {@code __Host-} when Secure: Path=/, no Domain, so a neighbouring sub-domain cannot plant its
   * own. Lax: the callback is a top-level navigation coming from the main site.
   */
  private NewCookie bindingCookie(String value, int maxAge) {
    return new NewCookie.Builder(CentralSignInCookie.name(cookieSecure))
        .value(value)
        .path("/")
        .maxAge(maxAge)
        .httpOnly(true)
        .secure(cookieSecure)
        .sameSite(NewCookie.SameSite.LAX)
        .build();
  }
}
