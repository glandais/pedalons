package fr.pedalons.api.auth;

import static fr.pedalons.common.TokenUtils.hashToken;
import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.route.Route;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.auth.AuthSessionRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * What a page asks with the cookie alone, its images first, while a refresh rotates the token it
 * holds (docs/LEDGER_*.md API-333): the previous token reads within the grace, as it refreshes.
 */
@QuarkusTest
class RefreshCookieGraceTest extends AbstractResourceTest {

  @Inject AuthSessionRepository authSessionRepository;

  private String path;
  private String first;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    Route route = dataService.createRoute(team1, user1, "Team Route", Visibility.TEAM);
    path = "/api/teams/" + team1Slug + "/routes/" + route.getSlug();
    first = dataService.createRefreshTokenForUser(user1);
  }

  /** What the site and its server do: the successor comes back in the cookie. */
  private static String refresh(String token) {
    Map<String, String> cookies =
        given()
            .contentType(ContentType.JSON)
            .cookie("refresh_token", token)
            .when()
            .post("/api/auth/refresh")
            .then()
            .statusCode(200)
            .extract()
            .cookies();
    return cookies.entrySet().stream()
        .filter(c -> c.getKey().endsWith("refresh_token") && !c.getValue().isEmpty())
        .map(Map.Entry::getValue)
        .findFirst()
        .orElseThrow();
  }

  private int readWith(String token) {
    return given().cookie("refresh_token", token).when().get(path).statusCode();
  }

  private void assertAnonymous(String token) {
    int status = readWith(token);
    assertTrue(status == 403 || status == 404, "answered " + status);
  }

  @Test
  void theTokenJustRotatedAwayStillReads() {
    assertEquals(200, readWith(first));

    String second = refresh(first);

    assertEquals(200, readWith(first));
    assertEquals(200, readWith(second));
    // Reading rotates nothing: the successor is still the session's current token
    assertTrue(authSessionRepository.findByRefreshTokenHash(hashToken(second)).isPresent());
  }

  @Test
  void pastTheGraceItReadsNothing() {
    String second = refresh(first);
    QuarkusTransaction.requiringNew()
        .run(() ->
            authSessionRepository.update(
                "rotatedAt = ?1 where previousRefreshTokenHash = ?2",
                Instant.now().minus(Duration.ofMinutes(5)),
                hashToken(first)));

    assertAnonymous(first);
    assertEquals(200, readWith(second));
  }

  @Test
  void aTokenTwoRotationsOldReadsNothing() {
    String second = refresh(first);
    refresh(second);

    assertAnonymous(first);
  }

  @Test
  void aSignedOutSessionReadsNothingWithinTheGrace() {
    refresh(first);
    given()
        .contentType(ContentType.JSON)
        .cookie("refresh_token", first)
        .when()
        .post("/api/auth/logout")
        .then()
        .statusCode(204);

    assertAnonymous(first);
  }
}
