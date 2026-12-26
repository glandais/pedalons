package fr.pedalons.api.oauth;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.oauth.JsonWebKeySetDto;
import fr.pedalons.dto.oauth.OAuthAuthorizationRequestDto;
import fr.pedalons.dto.oauth.OAuthAuthorizeRequest;
import fr.pedalons.dto.oauth.OAuthAuthorizeResponse;
import fr.pedalons.dto.oauth.OAuthErrorResponse;
import fr.pedalons.dto.oauth.OAuthReauthenticationRequest;
import fr.pedalons.dto.oauth.OAuthReauthenticationResponse;
import fr.pedalons.dto.oauth.OAuthTokenResponse;
import fr.pedalons.dto.oauth.OidcUserInfoResponse;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.auth.JwtKeys;
import fr.pedalons.service.oauth.OAuthResources;
import fr.pedalons.service.oauth.OAuthService;
import fr.pedalons.service.oauth.OidcDiscoveryService;
import fr.pedalons.service.oauth.OidcUserInfoService;
import fr.pedalons.service.security.annotation.MainSiteOnly;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.FormParam;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import java.util.Optional;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

/**
 * OAuth 2.0 authorization code flow with PKCE, for external applications (docs/LEDGER_*.md
 * API-199). The authorization endpoint itself is a page of the site, {@code /oauth/authorize}: it
 * shows the consent screen and calls {@link #authorize}; an application only ever calls {@link
 * #token}. Applications are registered first (docs/LEDGER_*.md API-201). The flow is described on
 * {@link OAuthService}.
 */
@Path("/api/oauth")
@Tag(
    name = "OAuth",
    description =
        "OAuth 2.0 authorization code flow with PKCE (S256), for external applications. Register"
            + " the application first in Profile > Devices and services > My applications: its"
            + " client_id is generated and its return addresses (redirect_uri) are compared"
            + " exactly. Then send the browser to the site's /oauth/authorize, and exchange the"
            + " code on /api/oauth/token; the refresh takes client_id too. With the openid scope"
            + " the exchange also returns an id_token (OpenID Connect), verified with the keys of"
            + " /api/oauth/jwks; /api/oauth/userinfo gives the member's identity and"
            + " /api/oauth/revoke ends an application's access. The two discovery documents are at"
            + " /.well-known/openid-configuration and /.well-known/oauth-authorization-server. No"
            + " client secret. The scope parameter is required and case sensitive: openid, profile,"
            + " email (identity) and read < participate < content < team_admin (data, a ladder:"
            + " asking for content gives read and participate too). The access token is the bearer"
            + " JWT every secured operation takes, but an operation refuses it with 403"
            + " insufficient_scope (WWW-Authenticate: Bearer error=\"insufficient_scope\","
            + " scope=\"…\") when the scopes of the application do not cover it, and a scope never"
            + " gives more than the member's role in each team. Some operations are never open to"
            + " an application: the account, the devices and the other applications, the"
            + " invitations and the roles, permanent deletion. prompt=none, prompt=login,"
            + " prompt=consent and max_age are understood (OpenID Connect): login and a max_age"
            + " gone by make the person sign in again before anything is issued; any other prompt"
            + " is refused in place. The id_token carries auth_time, the time of that sign-in in"
            + " seconds: an application that asked for a recent one must check it, since a person"
            + " can edit the address it was sent to."
            + " resource (RFC 8707) is read at the authorization and the token endpoint: one value"
            + " among the resources the server knows, else OAUTH_TARGET_INVALID or invalid_target;"
            + " the access token's aud then names the API and that resource. A client_id may also"
            + " be the https URL of the application's metadata document"
            + " (draft-ietf-oauth-client-id-metadata-document,"
            + " client_id_metadata_document_supported in the discovery): read at the authorization"
            + " for a signed-in member only, never vetted, with the consent asked every time.")
public class OAuthResource {

  private static final String AUTHORIZATION_CODE_GRANT = "authorization_code";
  private static final String REFRESH_TOKEN_GRANT = "refresh_token";

  @Inject OAuthService oauthService;
  @Inject OidcDiscoveryService discoveryService;
  @Inject OidcUserInfoService userInfoService;
  @Inject OAuthResources oauthResources;

  @GET
  @Path("/authorize")
  @MainSiteOnly
  @MemberSessionOnly
  @PermitAll
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthAuthorizationRequest",
      summary = "Read an OAuth authorization request before showing it",
      description =
          "Called by the consent screens of the site and the app with the query parameters the"
              + " application put on /oauth/authorize. Answers what to show — the registered name,"
              + " the return address found among the registered ones, the scopes — and where a"
              + " refusal sends the browser. An unknown client or an unregistered redirect_uri is"
              + " an error shown in place: nothing is ever sent to that address (RFC 6749"
              + " §4.1.2.1). A malformed request is shown in place too, never redirected: so is a"
              + " scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is"
              + " not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not"
              + " one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one"
              + " asked for (prompt=login, or max_age gone by) gets"
              + " OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket"
              + " (POST /api/oauth/reauthentication), sign in again, then read the request again"
              + " with it as reauthentication; with prompt=none, the decision sends login_required"
              + " back instead. The decision says"
              + " whether to ask the member (ASK), to approve without a screen because they already"
              + " agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with"
              + " an error (RETURN_ERROR when they approved this application before, OFFER_RETURN"
              + " with a card and a click otherwise). Needs a signed-in member, except with"
              + " prompt=none, which is answered without one (OFFER_RETURN, login_required).")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site;"
                + " FORBIDDEN: an application's or a device's token",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "200",
        description = "What to show",
        content = @Content(schema = @Schema(implementation = OAuthAuthorizationRequestDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "BAD_REQUEST, OAUTH_CLIENT_UNKNOWN, OAUTH_REDIRECT_URI_NOT_REGISTERED,"
                + " OAUTH_SCOPE_INVALID, OAUTH_TARGET_INVALID (resource unknown, or sent more than"
                + " once), OAUTH_CLIENT_METADATA_INVALID (the document a client_id URL points to"
                + " could not be read or is not valid), OAUTH_REQUEST_UNSUPPORTED or"
                + " OAUTH_REAUTHENTICATION_REQUIRED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description =
            "Not signed in, unless prompt=none; always for a client_id that is a URL: no document"
                + " is read for an anonymous request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "OAUTH_CLIENT_METADATA_RATE_LIMITED: too many client metadata documents read lately,"
                + " with Retry-After",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response authorizationRequest(
      @QueryParam("response_type") @Nullable String responseType,
      @QueryParam("client_id") @Nullable String clientId,
      @QueryParam("redirect_uri") @Nullable String redirectUri,
      @QueryParam("code_challenge") @Nullable String codeChallenge,
      @QueryParam("code_challenge_method") @Nullable String codeChallengeMethod,
      @QueryParam("state") @Nullable String state,
      @QueryParam("scope") @Nullable String scope,
      @QueryParam("nonce") @Nullable String nonce,
      @QueryParam("response_mode") @Nullable String responseMode,
      @QueryParam("prompt") @Nullable String prompt,
      @QueryParam("max_age") @Nullable String maxAge,
      @QueryParam("resource") @Nullable List<String> resource,
      @QueryParam("reauthentication") @Nullable String reauthentication) {
    return Response.ok(
            oauthService.describe(
                new OAuthService.AuthorizationParams(
                    responseType,
                    clientId,
                    redirectUri,
                    codeChallenge,
                    codeChallengeMethod,
                    state,
                    scope,
                    nonce,
                    responseMode,
                    prompt,
                    maxAge,
                    resource == null ? List.of() : resource,
                    reauthentication)))
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .build();
  }

  @POST
  @Path("/authorize")
  @MainSiteOnly
  @MemberSessionOnly
  @RolesAllowed("user")
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthAuthorize",
      summary = "Approve an OAuth authorization request",
      description =
          "Called by the site's consent screen once the signed-in user pressed « Autoriser »:"
              + " mints a single-use authorization code and returns the redirect_uri to send the"
              + " browser to. Not for applications — they send the browser to /oauth/authorize."
              + " Remembers what the member accepted from the application; with remembered=true,"
              + " approves from that consent without a screen. A body without scope is"
              + " refused (OAUTH_SCOPE_INVALID). prompt,"
              + " maxAge and reauthentication are those of the request: what GET checks about the"
              + " sign-in is checked again, before anything is written, and fails with"
              + " OAUTH_REAUTHENTICATION_REQUIRED, with prompt=none too.")
  @APIResponses({
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "OAUTH_CLIENT_METADATA_RATE_LIMITED: too many client metadata documents read lately,"
                + " with Retry-After",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "200",
        description = "Where to send the browser",
        content = @Content(schema = @Schema(implementation = OAuthAuthorizeResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request: an unknown client_id, a redirect_uri that is not one of the"
                + " application's registered ones, a challenge that is not S256, no explicit"
                + " confirmation, OAUTH_SCOPE_INVALID (a scope that is absent, empty or"
                + " unknown), OAUTH_TARGET_INVALID (a resource the server does not know),"
                + " OAUTH_CLIENT_METADATA_INVALID (the document of a client_id URL),"
                + " OAUTH_REQUEST_UNSUPPORTED, OAUTH_REAUTHENTICATION_REQUIRED, or"
                + " OAUTH_CONSENT_REQUIRED (remembered without a consent that covers"
                + " the scopes, or towards an address that is not a plain https one)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response authorize(@Valid OAuthAuthorizeRequest request) {
    return Response.ok(oauthService.authorize(request)).build();
  }

  @POST
  @Path("/reauthentication")
  @MainSiteOnly
  @MemberSessionOnly
  @PermitAll
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthReauthentication",
      summary = "Take the ticket of a request that asks for a new sign-in",
      description =
          "Called by the consent screens of the site and the app for a request with prompt=login"
              + " or max_age, before the person signs in: it records when the request was seen, so"
              + " that a sign-in made after can be told from an earlier one. Open without a"
              + " session, so that a person not signed in signs in once. The ticket is bound to the"
              + " parameters sent and to the site's domain, names nobody and is good for 15"
              + " minutes. Neither the client nor its document is read, and nothing is said of"
              + " them.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The ticket",
        content = @Content(schema = @Schema(implementation = OAuthReauthenticationResponse.class))),
    @APIResponse(
        responseCode = "400",
        description = "BAD_REQUEST: a parameter is missing or malformed",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "SIGN_IN_ON_MAIN_SITE: refused on a team's own domain, to be done on the main site;"
                + " FORBIDDEN: an application's or a device's token",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response reauthentication(@Valid @NotNull OAuthReauthenticationRequest request) {
    return Response.ok(oauthService.reauthentication(request))
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .build();
  }

  @POST
  @Path("/token")
  @PermitAll
  @NoScopeRequired
  @Consumes(MediaType.APPLICATION_FORM_URLENCODED)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthToken",
      summary = "Exchange an authorization code, or refresh an access token",
      description =
          "The OAuth 2.0 token endpoint (RFC 6749 §3.2), form-encoded."
              + " grant_type=authorization_code takes code, client_id, redirect_uri (both as sent"
              + " to /oauth/authorize) and code_verifier (PKCE); a code is good once, for five"
              + " minutes. grant_type=refresh_token takes refresh_token and client_id; the refresh"
              + " token rotates: keep the one of the answer. Access tokens last 15 minutes, the"
              + " access ends 90 days after the application was authorized, whatever its use (a"
              + " refresh token does not extend it): the user must then authorize it again. The"
              + " user can revoke it earlier from their profile. The response always carries scope,"
              + " the scopes the access holds. A refresh may send scope, included in what the"
              + " access holds: else invalid_scope, with nothing rotated; reducing the scope is not"
              + " supported, the token keeps the scopes of the access. resource (RFC 8707):"
              + " optional, one value; the access token's aud is then [API, resource]; at the"
              + " exchange it must be the one sent to /oauth/authorize, at the refresh the"
              + " access's own; else invalid_target.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Tokens",
        content = @Content(schema = @Schema(implementation = OAuthTokenResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "invalid_request, invalid_grant, invalid_scope, invalid_target or"
                + " unsupported_grant_type",
        content = @Content(schema = @Schema(implementation = OAuthErrorResponse.class)))
  })
  public Response token(
      @FormParam("grant_type") @Nullable String grantType,
      @FormParam("code") @Nullable String code,
      @FormParam("client_id") @Nullable String clientId,
      @FormParam("redirect_uri") @Nullable String redirectUri,
      @FormParam("code_verifier") @Nullable String codeVerifier,
      @FormParam("refresh_token") @Nullable String refreshToken,
      @FormParam("scope") @Nullable String scope,
      @FormParam("resource") @Nullable List<String> resource) {
    if (isBlank(grantType)) {
      return error(OAuthErrorResponse.INVALID_REQUEST, "grant_type is required");
    }
    // Before any code or session is read: this only reads the setting and tells nothing.
    String target;
    try {
      target = oauthResources.select(resource);
    } catch (OAuthResources.InvalidTargetException e) {
      return invalidTarget();
    }
    Optional<OAuthTokenResponse> tokens;
    switch (grantType) {
      case AUTHORIZATION_CODE_GRANT -> {
        if (isBlank(code) || isBlank(clientId) || isBlank(redirectUri) || isBlank(codeVerifier)) {
          return error(
              OAuthErrorResponse.INVALID_REQUEST,
              "code, client_id, redirect_uri and code_verifier are required");
        }
        try {
          tokens = oauthService.exchangeCode(code, clientId, redirectUri, codeVerifier, target);
        } catch (OAuthService.InvalidTargetException e) {
          return invalidTarget();
        }
      }
      case REFRESH_TOKEN_GRANT -> {
        if (isBlank(refreshToken) || isBlank(clientId)) {
          return error(
              OAuthErrorResponse.INVALID_REQUEST, "refresh_token and client_id are required");
        }
        try {
          tokens = oauthService.refresh(refreshToken, clientId, scope, target);
        } catch (OAuthService.InvalidTargetException e) {
          return invalidTarget();
        } catch (OAuthService.InvalidScopeException e) {
          return error(
              OAuthErrorResponse.INVALID_SCOPE,
              "scope must be included in the scopes the access holds");
        }
      }
      default -> {
        return error(
            OAuthErrorResponse.UNSUPPORTED_GRANT_TYPE,
            "grant_type must be authorization_code or refresh_token");
      }
    }
    if (tokens.isEmpty()) {
      return error(
          OAuthErrorResponse.INVALID_GRANT,
          "The code or refresh token is invalid, expired, revoked or was issued to another"
              + " client");
    }
    // RFC 6749 §5.1: a response carrying tokens is never cached.
    return Response.ok(tokens.get())
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .header("Pragma", "no-cache")
        .build();
  }

  @GET
  @Path("/jwks")
  @PermitAll
  @NoScopeRequired
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthJwks",
      summary = "The public keys that verify the tokens",
      description =
          "JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five"
              + " minutes: a key is published at least twice that before it signs.")
  @APIResponse(
      responseCode = "200",
      description = "The keys",
      content = @Content(schema = @Schema(implementation = JsonWebKeySetDto.class)))
  public Response jwks() {
    return Response.ok(discoveryService.jwks())
        .header(HttpHeaders.CACHE_CONTROL, "public, max-age=" + JwtKeys.JWKS_MAX_AGE_SECONDS)
        .build();
  }

  @GET
  @Path("/userinfo")
  @RolesAllowed("user")
  @RequiresScope(OAuthScope.OPENID)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthUserinfo",
      summary = "Identity of the signed-in user (OpenID Connect UserInfo)",
      description =
          "Takes the access token as a bearer, which needs the openid scope. Gives sub; with the"
              + " profile scope name, picture, locale and zoneinfo; with the email scope email and"
              + " email_verified. Never the platform role or any internal field.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The claims",
        content = @Content(schema = @Schema(implementation = OidcUserInfoResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "No valid access token, or its session was revoked",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "INSUFFICIENT_SCOPE: the access lacks the openid scope",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response userinfo() {
    return userinfoResponse();
  }

  @POST
  @Path("/userinfo")
  @RolesAllowed("user")
  @RequiresScope(OAuthScope.OPENID)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthUserinfoPost",
      summary = "Identity of the signed-in user, by POST (OpenID Connect Core §5.3.1)",
      description =
          "Same answer as the GET. The access token comes from the Authorization header only: an"
              + " access_token form field (RFC 6750 §2.2) is not supported and the body is"
              + " ignored.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The claims",
        content = @Content(schema = @Schema(implementation = OidcUserInfoResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "No valid access token, or its session was revoked",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "INSUFFICIENT_SCOPE: the access lacks the openid scope",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response userinfoPost() {
    return userinfoResponse();
  }

  private Response userinfoResponse() {
    return Response.ok(userInfoService.userInfo())
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .build();
  }

  @POST
  @Path("/revoke")
  @PermitAll
  @NoScopeRequired
  @Consumes(MediaType.APPLICATION_FORM_URLENCODED)
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthRevoke",
      summary = "Revoke an application's access",
      description =
          "RFC 7009, form-encoded: token is the application's refresh token or access token."
              + " Answers 200 with no body whatever the token, so nothing tells whether it was"
              + " valid. Only the access of an application is ended; a token of the site, the app"
              + " or a device is left alone. token_type_hint is accepted and ignored. client_id,"
              + " when sent, must be the application's.")
  @APIResponses({
    @APIResponse(responseCode = "200", description = "Done, or nothing to do"),
    @APIResponse(
        responseCode = "400",
        description = "invalid_request: token is missing",
        content = @Content(schema = @Schema(implementation = OAuthErrorResponse.class)))
  })
  public Response revoke(
      @FormParam("token") @Nullable String token,
      @FormParam("token_type_hint") @Nullable String tokenTypeHint,
      @FormParam("client_id") @Nullable String clientId) {
    if (isBlank(token)) {
      return error(OAuthErrorResponse.INVALID_REQUEST, "token is required");
    }
    oauthService.revoke(token, clientId);
    return Response.ok().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
  }

  private static boolean isBlank(@Nullable String value) {
    return value == null || value.isBlank();
  }

  private static Response invalidTarget() {
    return error(
        OAuthErrorResponse.INVALID_TARGET,
        "resource must be one of the resources this server knows");
  }

  private static Response error(String error, String description) {
    return Response.status(Response.Status.BAD_REQUEST)
        .entity(new OAuthErrorResponse(error, description))
        .type(MediaType.APPLICATION_JSON)
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .build();
  }
}
