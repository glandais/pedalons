package fr.pedalons.infrastructure.http;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** What a request may make the backend read into memory (docs/LEDGER_*.md SEC-44). */
@QuarkusTest
class RequestBodyLimitFilterTest extends AbstractResourceTest {

  private static final String OVERSIZED =
      "x".repeat((int) RequestBodyLimitFilter.MAX_SMALL_BODY_BYTES + 50_000);

  private static final String OVERSIZED_LOGIN =
      "{\"email\": \"someone@example.com\", \"password\": \"" + OVERSIZED + "\"}";

  @TestHTTPResource("/api/auth/login")
  URI login;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @Test
  void anonymousJson_overTheLimit_isRefused() {
    given()
        .contentType(ContentType.JSON)
        .body(OVERSIZED_LOGIN)
        .when()
        .post("/api/auth/login")
        .then()
        .statusCode(413);
  }

  @Test
  void anonymousChunkedJson_overTheLimit_isRefused() throws Exception {
    // A stream of unknown length: no Content-Length to look at.
    HttpRequest request =
        HttpRequest.newBuilder(login)
            .version(HttpClient.Version.HTTP_1_1)
            .header("Content-Type", "application/json")
            .POST(
                HttpRequest.BodyPublishers.ofInputStream(() ->
                    new ByteArrayInputStream(OVERSIZED_LOGIN.getBytes(StandardCharsets.UTF_8))))
            .build();
    try (HttpClient client = HttpClient.newHttpClient()) {
      assertEquals(413, client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode());
    }
  }

  @Test
  void anonymousForm_overTheLimit_isRefused() {
    given()
        .contentType("application/x-www-form-urlencoded")
        .body("grant_type=authorization_code&code=" + OVERSIZED)
        .when()
        .post("/api/oauth/token")
        .then()
        .statusCode(413);
  }

  /** The limit is the reader's: an ordinary validation error stays one. */
  @Test
  void anonymousJson_underTheLimit_isValidated() {
    given()
        .contentType(ContentType.JSON)
        .body("{\"email\": \"someone@example.com\", \"password\": \"" + "x".repeat(50_000) + "\"}")
        .when()
        .post("/api/auth/login")
        .then()
        .statusCode(400);
  }

  /** The clients refresh their token on a 401: a large upload without one must still get it. */
  @Test
  void protectedEndpoint_withoutToken_stillAnswers401() {
    given()
        .contentType(ContentType.JSON)
        .body(OVERSIZED_LOGIN)
        .when()
        .put("/api/gps/connections/HAMMERHEAD/auto-sync")
        .then()
        .statusCode(401);
  }

  @Test
  void authenticated_isNotBoundByTheAnonymousLimit() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body(OVERSIZED_LOGIN)
        .when()
        .put("/api/gps/connections/HAMMERHEAD/auto-sync")
        .then()
        .statusCode(not(equalTo(413)));
  }

  /** An account is free to create: a token must not lift the limit of the untyped passkey body. */
  @Test
  void authenticatedPasskey_overTheSmallLimit_isRefused() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body("{\"id\": \"" + OVERSIZED + "\"}")
        .when()
        .post("/api/auth/passkeys/authenticate")
        .then()
        .statusCode(413);
  }

  @Test
  void authenticatedJson_overTheJsonLimit_isRefused() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body("{\"name\": \"" + overTheJsonLimit() + "\"}")
        .when()
        .post("/api/gpx-previews/from-points")
        .then()
        .statusCode(413);
  }

  /** The JSON part of a multipart body is read into memory like a JSON body. */
  @Test
  void multipartJsonPart_overTheJsonLimit_isRefused() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .multiPart(
            "route", "{\"name\": \"" + overTheJsonLimit() + "\"}", ContentType.JSON.toString())
        .when()
        .post("/api/teams/any-team/routes")
        .then()
        .statusCode(413);
  }

  private static String overTheJsonLimit() {
    return "x".repeat((int) RequestBodyLimitFilter.MAX_JSON_BODY_BYTES + 50_000);
  }
}
