package fr.pedalons.api.oauth;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.oauth.OAuthServerMetadata;
import fr.pedalons.service.oauth.OidcDiscoveryService;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import jakarta.annotation.security.PermitAll;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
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

/**
 * The two well-known documents that describe the authorization server (docs/LEDGER_*.md API-268).
 * They live at the root, not under {@code /api}: the path is fixed by OpenID Connect Discovery 1.0
 * and RFC 8414. No {@code quarkus.http.root-path} is set, so this resource answers there; the
 * reverse proxy sends these two paths to the backend, the rest of {@code /.well-known} stays the
 * site's.
 */
@Path("/.well-known")
@PermitAll
@Tag(name = "OAuth")
public class OidcDiscoveryResource {

  private static final String CACHE_CONTROL = "public, max-age=3600";

  @Inject OidcDiscoveryService discoveryService;

  @GET
  @Path("/openid-configuration")
  @NoScopeRequired
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "openidConfiguration",
      summary = "OpenID Connect discovery document",
      description =
          "The endpoints, the signing keys and the capabilities of the authorization server of the"
              + " domain the request names (OpenID Connect Discovery 1.0).")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The metadata",
        content = @Content(schema = @Schema(implementation = OAuthServerMetadata.class))),
    @APIResponse(
        responseCode = "404",
        description = "No domain for this host",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response openidConfiguration() {
    return document();
  }

  @GET
  @Path("/oauth-authorization-server")
  @NoScopeRequired
  @Produces(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "oauthAuthorizationServerMetadata",
      summary = "OAuth 2.0 authorization server metadata",
      description = "The same document as the OpenID Connect one, at the path of RFC 8414.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The metadata",
        content = @Content(schema = @Schema(implementation = OAuthServerMetadata.class))),
    @APIResponse(
        responseCode = "404",
        description = "No domain for this host",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response oauthAuthorizationServerMetadata() {
    return document();
  }

  private Response document() {
    return Response.ok(discoveryService.metadata())
        .header(HttpHeaders.CACHE_CONTROL, CACHE_CONTROL)
        .build();
  }
}
