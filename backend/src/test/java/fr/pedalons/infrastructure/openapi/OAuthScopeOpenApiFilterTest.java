package fr.pedalons.infrastructure.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.security.annotation.Admin;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import java.io.IOException;
import org.eclipse.microprofile.openapi.OASFactory;
import org.eclipse.microprofile.openapi.models.OpenAPI;
import org.eclipse.microprofile.openapi.models.PathItem;
import org.jboss.jandex.Index;
import org.junit.jupiter.api.Test;

/** The value each annotation gives to {@code x-oauth-scope} (docs/LEDGER_*.md API-278). */
class OAuthScopeOpenApiFilterTest {

  /**
   * An interface nobody implements: the tests' Quarkus application indexes this class too, and
   * would serve a concrete one.
   */
  @Path("/things/")
  interface Things {
    @GET
    @RequiresScope(OAuthScope.READ)
    void list();

    @POST
    @RequiresScope({OAuthScope.EMAIL, OAuthScope.PROFILE})
    void create();

    @GET
    @Path("{id: [a-z]{2,4}\\d+}/parts/{part}")
    @NoScopeRequired
    void part();

    @PUT
    @Path("/{id}")
    @MemberSessionOnly
    void update();

    @DELETE
    @Path("/{id}")
    @Admin
    void delete();

    @GET
    @Path("/unclassified")
    void unclassified();
  }

  /** A service carries {@code @Admin} too, without a path: ignored. */
  interface Service {
    @Admin
    void delete();
  }

  private static String scopeOf(PathItem.HttpMethod verb, String path) throws IOException {
    PathItem item = OASFactory.createPathItem();
    item.setOperation(verb, OASFactory.createOperation());
    OpenAPI openAPI =
        OASFactory.createOpenAPI().paths(OASFactory.createPaths().addPathItem(path, item));

    new OAuthScopeOpenApiFilter(Index.of(Things.class, Service.class)).filterOpenAPI(openAPI);

    var extensions = item.getOperations().get(verb).getExtensions();
    return extensions == null ? null : (String) extensions.get(OAuthScopeOpenApiFilter.EXTENSION);
  }

  @Test
  void requiresScope_givesTheScope() throws IOException {
    assertEquals("read", scopeOf(PathItem.HttpMethod.GET, "/things"));
  }

  @Test
  void severalScopes_areSpaceSeparatedInTheCanonicalOrder() throws IOException {
    assertEquals("profile email", scopeOf(PathItem.HttpMethod.POST, "/things"));
  }

  @Test
  void noScopeRequired_givesNone_andTheExpressionOfAPathParameterIsDropped() throws IOException {
    assertEquals("none", scopeOf(PathItem.HttpMethod.GET, "/things/{id}/parts/{part}"));
  }

  @Test
  void memberSessionOnlyAndAdmin_giveNever() throws IOException {
    assertEquals("never", scopeOf(PathItem.HttpMethod.PUT, "/things/{id}"));
    assertEquals("never", scopeOf(PathItem.HttpMethod.DELETE, "/things/{id}"));
  }

  @Test
  void anOperationWithoutClassification_getsNoValue() throws IOException {
    assertNull(scopeOf(PathItem.HttpMethod.GET, "/things/unclassified"));
    assertNull(scopeOf(PathItem.HttpMethod.GET, "/elsewhere"));
  }
}
