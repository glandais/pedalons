package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.service.auth.TokenSigner;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A token names its session and the session is read on every request (docs/LEDGER_*.md API-268):
 * what ends the session ends the token at once, a 401 the site and the app refresh on.
 */
@QuarkusTest
class ImmediateLogoutTest extends AbstractResourceTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private static final String ME = "/api/users/me";

  @Inject AuthSessionRepository authSessionRepository;
  @Inject TokenSigner tokenSigner;

  @AfterEach
  void restoreTheForm() {
    tokenSigner.setOidcFormForTest(true);
  }

  private record Opened(AuthSession session, String refresh, String access) {}

  private Opened open(User user) {
    String refresh = "refresh-" + UUID.randomUUID();
    AuthSession session =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              AuthSession opened =
                  new AuthSession(
                      authSessionRepository
                          .getEntityManager()
                          .getReference(User.class, user.getId()),
                      TokenUtils.hashToken(refresh),
                      Instant.now().plus(Duration.ofDays(30)));
              authSessionRepository.persistAndFlush(opened);
              return opened;
            });
    return new Opened(session, refresh, testTokens.forSession(user, session));
  }

  private static int status(String token) {
    return given().auth().oauth2(token).when().get(ME).then().extract().statusCode();
  }

  @Test
  void logoutEndsTheTokenAtOnce() {
    Opened opened = open(user1);
    assertEquals(200, status(opened.access()));

    given()
        .contentType(ContentType.JSON)
        .cookie("refresh_token", opened.refresh())
        .when()
        .post("/api/auth/logout")
        .then()
        .statusCode(204);

    assertEquals(401, status(opened.access()));
  }

  @Test
  void logoutAllEndsEverySessionsToken() {
    Opened current = open(user1);
    Opened other = open(user1);

    given()
        .contentType(ContentType.JSON)
        .auth()
        .oauth2(current.access())
        .when()
        .post("/api/auth/logout-all")
        .then()
        .statusCode(204);

    assertEquals(401, status(current.access()));
    assertEquals(401, status(other.access()));
  }

  @Test
  void anExpiredSessionEndsItsToken() {
    Opened opened = open(user1);
    assertEquals(200, status(opened.access()));

    QuarkusTransaction.requiringNew()
        .run(() ->
            authSessionRepository.update(
                "expiresAt = ?2 where id = ?1",
                opened.session().getId(),
                Instant.now().minusSeconds(60)));

    assertEquals(401, status(opened.access()));
  }

  @Test
  void aTokenNamingAnotherUsersSessionIsRefused() {
    Opened ofUser2 = open(user2);

    assertEquals(401, status(testTokens.forSession(user1, ofUser2.session())));
  }

  @Test
  void aLegacySiteTokenWithoutSidSurvivesALogout() {
    tokenSigner.setOidcFormForTest(false);
    Opened opened = open(user1);
    String legacy = testTokens.forSession(user1, opened.session());
    assertEquals(200, status(legacy));

    given()
        .contentType(ContentType.JSON)
        .cookie("refresh_token", opened.refresh())
        .when()
        .post("/api/auth/logout")
        .then()
        .statusCode(204);

    // The previous form carries no sid for the site: nothing to read, as before (documented).
    assertEquals(200, status(legacy));
  }
}
