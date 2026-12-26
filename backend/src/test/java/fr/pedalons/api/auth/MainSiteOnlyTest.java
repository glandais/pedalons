package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.device.DeviceOAuthResource;
import fr.pedalons.api.oauth.OAuthResource;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.user.User;
import fr.pedalons.service.security.annotation.MainSiteOnly;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import jakarta.annotation.security.PermitAll;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/**
 * What a team's own domain (an alias) refuses (docs/LEDGER_*.md API-269): the nineteen operations
 * that sign someone in, mail an authentication link, run a passkey ceremony, consent for an
 * application, change the address or approve a device. Plus the platform's rights, which are never
 * exercised from an alias.
 */
@QuarkusTest
class MainSiteOnlyTest extends AbstractCentralSignInTest {

  private static final String REFUSED = "SIGN_IN_ON_MAIN_SITE";

  /**
   * The eighteen operations of docs/LEDGER_*.md API-269 §3.6, method and path, and the
   * re-authentication ticket of API-275.
   */
  private static final String OPERATIONS =
      """
      POST, /api/auth/register
      POST, /api/auth/verify-email/preview
      POST, /api/auth/verify-email
      POST, /api/auth/confirm-email-change
      POST, /api/auth/otp
      POST, /api/auth/otp/verify
      POST, /api/auth/login
      POST, /api/auth/forgot-password
      POST, /api/auth/reset-password
      POST, /api/auth/email/change-request
      GET, /api/auth/passkeys/registration-options
      POST, /api/auth/passkeys/register
      POST, /api/auth/passkeys/authentication-options
      POST, /api/auth/passkeys/authenticate
      GET, /api/oauth/authorize
      POST, /api/oauth/authorize
      POST, /api/oauth/reauthentication
      POST, /api/device/oauth/complete
      POST, /api/device/oauth/deny
      """;

  private Response call(String method, String path, String host, String token) {
    var spec = given().contentType(ContentType.JSON);
    if (!method.equals("GET")) {
      spec = spec.body("{}");
    }
    if (host != null) {
      spec = spec.header("X-Forwarded-Host", host);
    }
    if (token != null) {
      spec = spec.auth().oauth2(token);
    }
    return spec.when().request(method, path);
  }

  private static void assertRefused(Response r) {
    r.then().statusCode(403);
    assertEquals(REFUSED, r.jsonPath().getString("code"));
  }

  private static void assertNotRefused(Response r) {
    String code =
        r.contentType() != null && r.contentType().contains("json")
            ? r.jsonPath().getString("code")
            : null;
    assertNotEquals(REFUSED, code, "answered " + r.statusCode());
  }

  @Test
  void theListHasNineteenOperations() {
    assertEquals(19, OPERATIONS.strip().lines().count());
  }

  @ParameterizedTest
  @CsvSource(textBlock = OPERATIONS)
  void onAnAlias_everyOperationIsRefused(String method, String path) {
    // A member's token of the alias itself (what the central sign-in opens), the strongest caller.
    String token = testTokens.forAlias(user1, alias.getId());

    assertRefused(call(method.trim(), path.trim(), ALIAS_HOST, token));
  }

  @ParameterizedTest
  @CsvSource(textBlock = OPERATIONS)
  void onTheMainSite_noOperationIsRefusedForTheDomain(String method, String path) {
    Response r = call(method.trim(), path.trim(), domain.getDomain(), testTokens.site(user1));

    assertNotRefused(r);
  }

  @Test
  void onAnAlias_theReauthenticationTicketIsRefusedWithoutASessionToo() {
    assertRefused(call("POST", "/api/oauth/reauthentication", ALIAS_HOST, null));
  }

  @Test
  void onAnAlias_theOtherOperationsStayOpen() {
    String token = testTokens.forAlias(user1, alias.getId());

    assertNotRefused(call("POST", "/api/auth/refresh", ALIAS_HOST, null));
    assertNotRefused(call("POST", "/api/auth/logout", ALIAS_HOST, null));
    assertNotRefused(call("POST", "/api/auth/logout-all", ALIAS_HOST, token));
    assertNotRefused(call("GET", "/api/auth/passkeys", ALIAS_HOST, token));
    assertNotRefused(call("POST", "/api/device/oauth/device", ALIAS_HOST, null));
    assertNotRefused(call("POST", "/api/oauth/token", ALIAS_HOST, null));
  }

  // --- The guard: an endpoint added without the annotation fails here ---

  private static boolean has(Method m, Class<? extends java.lang.annotation.Annotation> a) {
    return m.isAnnotationPresent(a);
  }

  private static String name(Method m) {
    Path p = m.getAnnotation(Path.class);
    return m.getDeclaringClass().getSimpleName() + "#" + m.getName() + (p != null ? p.value() : "");
  }

  @Test
  void everyPostOpenToAnyoneOfTheAuthAndPasskeyResources_isMainSiteOnly_exceptRefreshAndLogout() {
    List<String> missing = new ArrayList<>();
    for (Class<?> resource : List.of(AuthResource.class, PasskeyResource.class)) {
      for (Method m : resource.getDeclaredMethods()) {
        if (has(m, POST.class) && has(m, PermitAll.class) && !has(m, MainSiteOnly.class)) {
          Path p = m.getAnnotation(Path.class);
          String path = p == null ? "" : p.value();
          if (!Set.of("/refresh", "/logout").contains(path)) {
            missing.add(name(m));
          }
        }
      }
    }
    assertTrue(missing.isEmpty(), "Missing @MainSiteOnly: " + missing);
  }

  @Test
  void everyMemberSessionOperationOfTheDeviceAndOAuthResources_isMainSiteOnly() {
    List<String> missing = new ArrayList<>();
    for (Class<?> resource : List.of(DeviceOAuthResource.class, OAuthResource.class)) {
      for (Method m : resource.getDeclaredMethods()) {
        if (has(m, MemberSessionOnly.class) && !has(m, MainSiteOnly.class)) {
          missing.add(name(m));
        }
      }
    }
    assertTrue(missing.isEmpty(), "Missing @MainSiteOnly: " + missing);
  }

  @Test
  void theAnnotatedOperationsAreExactlyTheListOfTheDesign() {
    Set<String> annotated = new TreeSet<>();
    for (Class<?> resource :
        List.of(
            AuthResource.class,
            PasskeyResource.class,
            OAuthResource.class,
            DeviceOAuthResource.class)) {
      for (Method m : resource.getDeclaredMethods()) {
        if (has(m, MainSiteOnly.class)) {
          annotated.add(name(m));
        }
      }
    }
    // Nineteen, the two central-sign-in reads and emission excluded (their own resource).
    assertEquals(19, annotated.size(), annotated.toString());
    assertFalse(annotated.stream().anyMatch(n -> n.contains("#refresh")));
    assertFalse(annotated.stream().anyMatch(n -> n.contains("#logout")));
  }

  // --- A session opened on an alias is alive on that alias only ---

  @Test
  void anAliasSessionsToken_isWorthSomethingOnItsAliasOnly() {
    var other =
        dataService.createDomainAlias(
            "autre.localhost", domain, team1, "Autre", "http://autre.localhost");
    String token = testTokens.forAlias(user1, alias.getId());

    given()
        .auth()
        .oauth2(token)
        .header("X-Forwarded-Host", ALIAS_HOST)
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(200);
    given().auth().oauth2(token).when().get("/api/users/me").then().statusCode(401);
    given()
        .auth()
        .oauth2(token)
        .header("X-Forwarded-Host", other.getHostname())
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(401);
    // The main site's passkeys cannot be reached with it.
    given()
        .auth()
        .oauth2(token)
        .when()
        .get("/api/auth/passkeys/registration-options")
        .then()
        .statusCode(401);
    // One way: a token of the main site keeps working on the alias.
    given()
        .auth()
        .oauth2(testTokens.site(user1))
        .header("X-Forwarded-Host", ALIAS_HOST)
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(200);
  }

  // --- The platform's rights are not exercised from an alias ---

  @Test
  void platformAdmin_isAnAdminOnTheMainSiteOnly() {
    User admin = dataService.createPlatformAdminUser("padmin-alias@example.com", "Platform Admin");
    String path = "/api/admin/domains/" + TsidUtils.toString(domain.getId()) + "/aliases";

    given().auth().oauth2(testTokens.site(admin)).when().get(path).then().statusCode(200);

    // The same person, signed in on the alias: a member's rights there, nothing more.
    given()
        .auth()
        .oauth2(testTokens.forAlias(admin, alias.getId()))
        .header("X-Forwarded-Host", ALIAS_HOST)
        .when()
        .get(path)
        .then()
        .statusCode(403);
    // Even a token of the main site, carried to the alias.
    given()
        .auth()
        .oauth2(testTokens.site(admin))
        .header("X-Forwarded-Host", ALIAS_HOST)
        .when()
        .get(path)
        .then()
        .statusCode(403);
  }
}
