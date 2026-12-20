package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.service.auth.JwtKeys;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The public keys the backend's tokens are verified with (docs/LEDGER_*.md API-268). */
@QuarkusTest
class OAuthJwksTest extends AbstractResourceTest {

  @Inject JwtKeys jwtKeys;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @Test
  void listsThePublicKeysOnly_withoutAToken() {
    List<Map<String, Object>> keys =
        given()
            .when()
            .get("/api/oauth/jwks")
            .then()
            .statusCode(200)
            .header("Cache-Control", "public, max-age=" + JwtKeys.JWKS_MAX_AGE_SECONDS)
            .body("keys", not(empty()))
            .extract()
            .path("keys");

    for (Map<String, Object> key : keys) {
      assertEquals("RSA", key.get("kty"));
      assertEquals("sig", key.get("use"));
      assertEquals("RS256", key.get("alg"));
      assertTrue(key.containsKey("kid") && key.containsKey("n") && key.containsKey("e"));
      for (String privateParam : List.of("d", "p", "q", "dp", "dq", "qi")) {
        assertTrue(!key.containsKey(privateParam), privateParam);
      }
    }
    assertTrue(keys.stream().anyMatch(k -> jwtKeys.signingKid().equals(k.get("kid"))));
  }

  @Test
  void anAliasServesTheSameKeys() {
    dataService.createDomainAlias(
        "club.localhost", domain, team1, "Club Exemple", "http://club.localhost");
    String onTheDomain =
        given().when().get("/api/oauth/jwks").then().statusCode(200).extract().asString();

    List<String> kids =
        given()
            .header("X-Forwarded-Host", "club.localhost")
            .when()
            .get("/api/oauth/jwks")
            .then()
            .statusCode(200)
            .body(equalTo(onTheDomain))
            .extract()
            .path("keys.kid");

    assertTrue(kids.contains(jwtKeys.signingKid()));
  }
}
