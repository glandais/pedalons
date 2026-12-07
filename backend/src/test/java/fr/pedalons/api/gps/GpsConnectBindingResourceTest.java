package fr.pedalons.api.gps;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.TokenResponse;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.service.security.DomainResolver;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A GPS connection is only completed by whoever started it: the browser holding the cookie, or the
 * app signed in to the same account (docs/LEDGER_*.md SEC-47). Garmin is mocked.
 */
@QuarkusTest
class GpsConnectBindingResourceTest extends AbstractResourceTest {

  private static final String COOKIE = "gps_oauth";

  @Inject DomainResolver domainResolver;
  @Inject GpsServiceConnectionRepository connectionRepository;

  @InjectMock GarminClient garminClient;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
    dataService.createDomainGpsCredential(domain, GpsServiceType.GARMIN, "garmin-client-id");
    // The state stands alone as the authorization URL: what the tests need back.
    when(garminClient.getAuthorizationUrl(anyString(), anyString()))
        .thenAnswer(invocation -> invocation.getArgument(0));
    when(garminClient.exchangeCode(anyString(), anyString()))
        .thenReturn(new TokenResponse("access", "refresh", 86400L, null));
  }

  private Response start(String user, String origin) {
    var request = given().auth().oauth2(getAccessToken(user));
    if (origin != null) request = request.queryParam("origin", origin);
    return request
        .when()
        .get("/api/gps/connect/GARMIN")
        .then()
        .statusCode(200)
        .extract()
        .response();
  }

  private ValidatableResponse callback(String state, String cookie) {
    var request = given().queryParam("code", "a code&more").queryParam("state", state);
    if (cookie != null) request = request.cookie(COOKIE, cookie);
    return request.redirects().follow(false).when().get("/api/gps/callback/garmin").then();
  }

  private ValidatableResponse complete(String user, String state) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType(ContentType.JSON)
        .body("{\"code\": \"the-code\", \"state\": \"" + state + "\"}")
        .when()
        .post("/api/gps/complete/GARMIN")
        .then();
  }

  private void assertConnected(User user, boolean connected) {
    assertEquals(
        connected,
        QuarkusTransaction.requiringNew()
            .call(() ->
                connectionRepository
                    .findByUserAndService(user.getId(), GpsServiceType.GARMIN)
                    .isPresent()));
  }

  @Test
  void theBrowserThatStarted_isConnected() {
    Response started = start(USER1, null);
    assertEquals("/api/gps/callback/garmin", started.getDetailedCookie(COOKIE).getPath());

    callback(started.path("authorizationUrl"), started.getCookie(COOKIE))
        .statusCode(307)
        .header("Location", endsWith("/profile/devices?gps_connected=garmin"));

    assertConnected(user1, true);
  }

  @Test
  void anotherBrowser_isRefusedBeforeAnyExchange() {
    String state = start(USER1, "WEB").path("authorizationUrl");
    String otherCookie = start(USER2, "WEB").getCookie(COOKIE);

    for (String cookie : new String[] {null, "", otherCookie}) {
      callback(state, cookie)
          .statusCode(307)
          .header("Location", endsWith("?gps_error=connection_failed"));
    }

    verify(garminClient, never()).exchangeCode(anyString(), anyString());
    assertConnected(user1, false);
  }

  @Test
  void startedByTheApp_theCallbackOnlyReopensIt_andTheAppCompletes() {
    Response started = start(USER1, "APP");
    String state = started.path("authorizationUrl");
    assertEquals(null, started.getCookie(COOKIE));

    callback(state, null)
        .statusCode(200)
        .contentType(ContentType.HTML)
        .header("Cache-Control", "no-store")
        .body(
            containsString(
                "pedalons://gps/callback?service=GARMIN&amp;returnTo=PROFILE"
                    + "&amp;code=a%20code%26more&amp;state="
                    + state));
    verify(garminClient, never()).exchangeCode(anyString(), anyString());
    assertConnected(user1, false);

    complete(USER1, state).statusCode(204);
    assertConnected(user1, true);

    // Single use.
    complete(USER1, state).statusCode(400).body("code", equalTo("GPS_INVALID_STATE"));
  }

  @Test
  void startedByTheApp_anotherAccountCannotComplete() {
    String state = start(USER1, "APP").path("authorizationUrl");

    complete(USER2, state).statusCode(400).body("code", equalTo("GPS_INVALID_STATE"));

    verify(garminClient, never()).exchangeCode(anyString(), anyString());
    assertConnected(user1, false);
    assertConnected(user2, false);
  }

  /** Otherwise whoever started on the site could finish elsewhere, without the cookie. */
  @Test
  void startedOnTheSite_theAppCannotComplete() {
    String state = start(USER1, "WEB").path("authorizationUrl");

    complete(USER1, state).statusCode(400).body("code", equalTo("GPS_INVALID_STATE"));
    assertConnected(user1, false);
  }

  @Test
  void startedByTheApp_aRefusalReopensItToo() {
    String state = start(USER1, "APP").path("authorizationUrl");

    given()
        .queryParam("error", "access_denied")
        .queryParam("state", state)
        .when()
        .get("/api/gps/callback/garmin")
        .then()
        .statusCode(200)
        .body(containsString("&amp;error=access_denied"))
        .body(not(containsString("code=")));
  }

  @Test
  void complete_withoutAuth_shouldReturn401() {
    given()
        .contentType(ContentType.JSON)
        .body("{\"code\": \"c\", \"state\": \"s\"}")
        .when()
        .post("/api/gps/complete/GARMIN")
        .then()
        .statusCode(401);
  }
}
