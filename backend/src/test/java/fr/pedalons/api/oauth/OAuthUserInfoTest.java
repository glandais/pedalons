package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.user.UserRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The UserInfo endpoint (docs/LEDGER_*.md API-268): the caller's identity, nothing internal. */
@QuarkusTest
class OAuthUserInfoTest extends AbstractResourceTest {

  @Inject UserRepository userRepository;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private ValidatableResponse userinfo(String token) {
    return given().auth().oauth2(token).when().get("/api/oauth/userinfo").then();
  }

  private void assertKeys(ValidatableResponse response, Set<String> expected) {
    Set<String> keys =
        new java.util.HashSet<>(response.extract().jsonPath().<String, Object>getMap("$").keySet());
    assertEquals(expected, keys);
  }

  @Test
  void givesTheIdentityOfTheSiteTokensUser_andNothingInternal() {
    String userId =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              User user = userRepository.find("email", "user1@example.com").firstResult();
              user.setAvatarUrl("/api/download/public/avatars/abc/256");
              user.setLanguage("fr");
              user.setTimezone("Europe/Paris");
              return TsidUtils.toString(user.getId());
            });

    ValidatableResponse response =
        userinfo(getAccessToken(USER1))
            .statusCode(200)
            .header("Cache-Control", "no-store")
            .body("sub", equalTo(userId))
            .body("name", equalTo("Test User 1"))
            .body("email", equalTo("user1@example.com"))
            .body("picture", equalTo("http://localhost:5173/api/download/public/avatars/abc/256"))
            .body("locale", equalTo("fr"))
            .body("zoneinfo", equalTo("Europe/Paris"));
    assertKeys(
        response,
        Set.of("sub", "name", "email", "email_verified", "picture", "locale", "zoneinfo"));
  }

  @Test
  void nullValuesAreLeftOut() {
    userinfo(getAccessToken(USER2))
        .statusCode(200)
        .body("$", not(hasKey("picture")))
        .body("$", not(hasKey("locale")))
        .body("$", not(hasKey("zoneinfo")));
  }

  @Test
  void anApplicationTokenAlsoGetsIt_aMeterDoesNot_andAPlatformAdminNothingMore() {
    User admin = dataService.createPlatformAdminUser("admin@example.com", "Admin");
    // A meter is kept to the device operations (docs/LEDGER_*.md SEC-62).
    userinfo(testTokens.device(user1, "karoo")).statusCode(403);
    userinfo(testTokens.device(user1, "oauth:Mon appli"))
        .statusCode(200)
        .body("$", not(hasKey("platformRole")));
    userinfo(testTokens.site(admin))
        .statusCode(200)
        .body("$", not(hasKey("platformRole")))
        .body("$", not(hasKey("connectedServices")))
        .body("$", not(hasKey("plannerQuota")))
        .body("$", not(hasKey("id")));
  }

  @Test
  void anApplicationGetsTheClaimsOfItsScopes() {
    userinfo(token(Set.of(OAuthScope.OPENID)))
        .statusCode(200)
        .body("sub", equalTo(TsidUtils.toString(user1.getId())))
        .body("$", not(hasKey("name")))
        .body("$", not(hasKey("email")))
        .body("$", not(hasKey("email_verified")))
        .body("$", not(hasKey("picture")))
        .body("$", not(hasKey("locale")))
        .body("$", not(hasKey("zoneinfo")));

    userinfo(token(Set.of(OAuthScope.OPENID, OAuthScope.PROFILE)))
        .statusCode(200)
        .body("name", equalTo("Test User 1"))
        .body("$", not(hasKey("email")))
        .body("$", not(hasKey("email_verified")));

    userinfo(token(Set.of(OAuthScope.OPENID, OAuthScope.EMAIL)))
        .statusCode(200)
        .body("email", equalTo("user1@example.com"))
        .body("email_verified", notNullValue())
        .body("$", not(hasKey("name")));
  }

  @Test
  void anApplicationWithoutOpenid_isRefusedWithTheScopeItNeeds() {
    for (ValidatableResponse response :
        new ValidatableResponse[] {
          userinfo(token(Set.of(OAuthScope.READ))),
          given()
              .auth()
              .oauth2(token(Set.of(OAuthScope.READ)))
              .when()
              .post("/api/oauth/userinfo")
              .then()
        }) {
      response
          .statusCode(403)
          .body("code", equalTo("INSUFFICIENT_SCOPE"))
          .header(
              "WWW-Authenticate", equalTo("Bearer error=\"insufficient_scope\", scope=\"openid\""));
    }
  }

  @Test
  void theSitesToken_getsEveryClaim() {
    assertKeys(
        userinfo(getAccessToken(USER2)).statusCode(200),
        Set.of("sub", "name", "email", "email_verified"));
  }

  private String token(Set<OAuthScope> scopes) {
    return testTokens.forApplication(user1, "pdl_test", scopes);
  }

  @Test
  void aPostAnswersLikeAGet_withTheHeaderOnly() {
    String token = getAccessToken(USER1);
    String get = userinfo(token).statusCode(200).extract().asString();
    ValidatableResponse post =
        given()
            .auth()
            .oauth2(token)
            .when()
            .post("/api/oauth/userinfo")
            .then()
            .statusCode(200)
            .header("Cache-Control", "no-store");
    assertEquals(get, post.extract().asString());

    given().when().post("/api/oauth/userinfo").then().statusCode(401);
    // The token is not read from the body (RFC 6750 §2.2 is not supported).
    given()
        .contentType(io.restassured.http.ContentType.URLENC)
        .formParam("access_token", token)
        .when()
        .post("/api/oauth/userinfo")
        .then()
        .statusCode(401);
  }

  @Test
  void needsAValidLiveToken() {
    given().when().get("/api/oauth/userinfo").then().statusCode(401);

    String token = getAccessToken(USER1);
    given()
        .contentType(io.restassured.http.ContentType.JSON)
        .auth()
        .oauth2(token)
        .when()
        .post("/api/auth/logout-all")
        .then()
        .statusCode(204);
    userinfo(token).statusCode(401);
  }
}
