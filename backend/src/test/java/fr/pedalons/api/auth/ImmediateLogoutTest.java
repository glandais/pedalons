package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.AuthToken;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.AuthTokenType;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.AuthTokenRepository;
import fr.pedalons.repository.user.UserRepository;
import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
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
  @Inject AuthTokenRepository authTokenRepository;
  @Inject UserRepository userRepository;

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

  private void setPassword(User user, String password) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            userRepository.update(
                "passwordHash = ?2 where id = ?1", user.getId(), BcryptUtil.bcryptHash(password)));
  }

  private int signInOver(Opened previous, String password) {
    return given()
        .contentType(ContentType.JSON)
        .cookie("refresh_token", previous.refresh())
        .body(Map.of("email", user1.getEmail(), "password", password))
        .when()
        .post("/api/auth/login")
        .then()
        .extract()
        .statusCode();
  }

  /** Signed in again over a session, the browser loses its cookie: that session ends (API-275). */
  @Test
  void signingInAgain_endsTheSessionTheCookieHeld_andNoOther() {
    setPassword(user1, "un-mot-de-passe-1");
    Opened replaced = open(user1);
    Opened elsewhere = open(user1);

    assertEquals(200, signInOver(replaced, "un-mot-de-passe-1"));

    assertEquals(401, status(replaced.access()));
    assertEquals(200, status(elsewhere.access()));
  }

  @Test
  void aFailedSignIn_keepsTheSession() {
    setPassword(user1, "un-mot-de-passe-1");
    Opened kept = open(user1);

    assertEquals(400, signInOver(kept, "un-autre"));

    assertEquals(200, status(kept.access()));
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

  /** A password reset link for {@code user}, as forgot-password would mail it. */
  private String resetLink(User user) {
    String link = "reset-" + UUID.randomUUID();
    QuarkusTransaction.requiringNew()
        .run(() ->
            authTokenRepository.persist(
                new AuthToken(
                    userRepository.getEntityManager().getReference(User.class, user.getId()),
                    user.getEmail(),
                    TokenUtils.hashToken(link),
                    AuthTokenType.PASSWORD_RESET,
                    Instant.now().plus(Duration.ofMinutes(5)),
                    domain.getId())));
    return link;
  }

  @Test
  void aPasswordResetEndsTheTokensBeforeItButNotTheOneItIssues() {
    Opened before = open(user1);
    assertEquals(200, status(before.access()));

    String issued =
        given()
            .contentType(ContentType.JSON)
            .body("{\"token\": \"" + resetLink(user1) + "\", \"newPassword\": \"brand-new-pass\"}")
            .when()
            .post("/api/auth/reset-password")
            .then()
            .statusCode(200)
            .extract()
            .path("accessToken");

    assertEquals(401, status(before.access()));
    // The reset revokes every session before opening its own: the token it returns still works.
    assertEquals(200, status(issued));
  }

  @Test
  void deletingTheAccountEndsEverySessionsToken() {
    User leaving = dataService.createUser(domain, "leaving@example.com", "Leaving");
    Opened current = open(leaving);
    Opened other = open(leaving);
    assertEquals(200, status(other.access()));

    given().auth().oauth2(current.access()).when().delete(ME).then().statusCode(204);

    assertEquals(401, status(current.access()));
    assertEquals(401, status(other.access()));
  }

  @Test
  void deletingAProtectedAccountKeepsItButEndsItsToken() {
    // The store reviewers' demo account (pedalons.account-deletion.protected-emails, %test value).
    User reviewer = dataService.createUser(domain, "store-reviewer@example.com", "Store reviewer");
    Opened opened = open(reviewer);

    given().auth().oauth2(opened.access()).when().delete(ME).then().statusCode(204);

    User after =
        QuarkusTransaction.requiringNew().call(() -> userRepository.findById(reviewer.getId()));
    assertFalse(after.isDeleted());
    assertEquals(401, status(opened.access()));
  }
}
