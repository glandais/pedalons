package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.repository.auth.AuthSessionRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** RFC 7009 revocation (docs/LEDGER_*.md API-268): an application's access, and only that. */
@QuarkusTest
class OAuthRevokeTest extends AbstractResourceTest {

  private static final String CLIENT = "Mon appli";

  @Inject AuthSessionRepository authSessionRepository;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  /** An application session with a known refresh token; returns its id. */
  private Long applicationSession(String refreshToken, String client) {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          AuthSession session =
              new AuthSession(
                  authSessionRepository
                      .getEntityManager()
                      .getReference(fr.pedalons.domain.user.User.class, user1.getId()),
                  TokenUtils.hashToken(refreshToken),
                  Instant.now().plus(Duration.ofDays(30)));
          session.setDeviceClient(client);
          authSessionRepository.persistAndFlush(session);
          return session.getId();
        });
  }

  private boolean revoked(Long sessionId) {
    return QuarkusTransaction.requiringNew()
        .call(() -> authSessionRepository.findById(sessionId).isRevoked());
  }

  private ValidatableResponse revoke(Map<String, String> form) {
    return given()
        .contentType(ContentType.URLENC)
        .formParams(form)
        .when()
        .post("/api/oauth/revoke")
        .then();
  }

  @Test
  void aRefreshTokenEndsTheApplicationsAccess() {
    Long id = applicationSession("rt-app", "oauth:" + CLIENT);

    revoke(Map.of("token", "rt-app", "token_type_hint", "refresh_token"))
        .statusCode(200)
        .header("Cache-Control", "no-store")
        .body(emptyString());

    assertEquals(true, revoked(id));
  }

  @Test
  void anAccessTokenEndsIt() {
    Long id = applicationSession("rt-access", "oauth:" + CLIENT);
    String access =
        QuarkusTransaction.requiringNew()
            .call(() -> testTokens.forSession(user1, authSessionRepository.findById(id)));
    revoke(Map.of("token", access)).statusCode(200);
    assertEquals(true, revoked(id));
  }

  @Test
  void aRevokedApplicationsTokensStopWorking() {
    Long id = applicationSession("rt-stop", "oauth:" + CLIENT);
    String access =
        QuarkusTransaction.requiringNew()
            .call(() -> testTokens.forSession(user1, authSessionRepository.findById(id)));
    given().auth().oauth2(access).when().get("/api/oauth/userinfo").then().statusCode(200);

    revoke(Map.of("token", "rt-stop")).statusCode(200);

    given().auth().oauth2(access).when().get("/api/oauth/userinfo").then().statusCode(401);
  }

  @Test
  void anotherClientIdOrAnUnknownOrMalformedTokenChangesNothing_andStillAnswers200() {
    Long id = applicationSession("rt-keep", "oauth:" + CLIENT);

    revoke(Map.of("token", "rt-keep", "client_id", "Autre")).statusCode(200);
    revoke(Map.of("token", "unknown")).statusCode(200);
    revoke(Map.of("token", "a.b.c")).statusCode(200);

    assertEquals(false, revoked(id));
  }

  @Test
  void aSiteOrADeviceSessionIsNeverRevokedHere() {
    Long site = applicationSession("rt-site", null);
    Long karoo = applicationSession("rt-karoo", "karoo");

    revoke(Map.of("token", "rt-site")).statusCode(200);
    revoke(Map.of("token", "rt-karoo")).statusCode(200);

    assertEquals(false, revoked(site));
    assertEquals(false, revoked(karoo));
  }

  @Test
  void theRefreshTokenARenewalJustReplacedStillEndsIt() {
    Long id = applicationSession("rt-before", "oauth:" + CLIENT);
    // What a renewal does: the presented token becomes the previous one, a new one replaces it.
    assertEquals(
        1,
        QuarkusTransaction.requiringNew()
            .call(() ->
                authSessionRepository.rotate(
                    id, TokenUtils.hashToken("rt-before"), TokenUtils.hashToken("rt-after"))));

    revoke(Map.of("token", "rt-before")).statusCode(200);

    assertEquals(true, revoked(id));
  }

  @Test
  void theApplicationsOwnClientIdEndsIt() {
    Long id = applicationSession("rt-own", "oauth:" + CLIENT);

    revoke(Map.of("token", "rt-own", "client_id", CLIENT)).statusCode(200);

    assertEquals(true, revoked(id));
  }

  @Test
  void anAccessTokenOfTheSiteOrOfADeviceChangesNothing_andStillAnswers200() {
    Long site = applicationSession("rt-site-access", null);
    String siteAccess =
        QuarkusTransaction.requiringNew()
            .call(() -> testTokens.forSession(user1, authSessionRepository.findById(site)));
    // A paired device's token, signed as the device flow signs it, on a session of its own.
    String karooAccess = testTokens.device(user1, "karoo");
    Long karoo =
        QuarkusTransaction.requiringNew()
            .call(() ->
                authSessionRepository
                    .find("user.id = ?1 and deviceClient = ?2", user1.getId(), "karoo")
                    .singleResult()
                    .getId());

    revoke(Map.of("token", siteAccess)).statusCode(200).body(emptyString());
    revoke(Map.of("token", karooAccess, "token_type_hint", "access_token"))
        .statusCode(200)
        .body(emptyString());

    assertEquals(false, revoked(site));
    assertEquals(false, revoked(karoo));
    given().auth().oauth2(siteAccess).when().get("/api/users/me").then().statusCode(200);
  }

  @Test
  void aRefreshTokenOfAnotherDomainChangesNothing() {
    Long id = applicationSession("rt-other", "oauth:" + CLIENT);
    dataService.createDomain("other.example.com", "Other", "https://other.example.com");

    given()
        .header("X-Forwarded-Host", "other.example.com")
        .contentType(ContentType.URLENC)
        .formParams(Map.of("token", "rt-other"))
        .when()
        .post("/api/oauth/revoke")
        .then()
        .statusCode(200);

    assertEquals(false, revoked(id));
  }

  @Test
  void aMissingTokenIsAnInvalidRequest() {
    Map<String, String> form = new HashMap<>();
    form.put("token", " ");
    revoke(form)
        .statusCode(400)
        .header("Cache-Control", "no-store")
        .body("error", equalTo("invalid_request"));
    given()
        .contentType(ContentType.URLENC)
        .when()
        .post("/api/oauth/revoke")
        .then()
        .statusCode(400)
        .body("error", equalTo("invalid_request"));
  }
}
