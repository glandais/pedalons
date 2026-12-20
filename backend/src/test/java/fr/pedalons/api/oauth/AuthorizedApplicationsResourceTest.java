package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * « Applications autorisées » (docs/LEDGER_*.md API-270): what the member gave each application, and
 * the withdrawal of its access. Only the member's own, never the owner of an application, never the
 * session ids.
 */
@QuarkusTest
class AuthorizedApplicationsResourceTest extends AbstractResourceTest {

  private static final String PATH = "/api/users/me/authorized-applications";

  @Inject TestOAuthClients clients;
  @Inject OAuthConsentRepository consentRepository;

  private OAuthClient carnet;
  private OAuthClient velo;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    carnet = clients.declare(user2, "Carnet", "https://carnet.example.org/cb");
    velo = clients.declare(user2, "Vélo", "https://velo.example.org/cb");
  }

  private ValidatableResponse list(String token) {
    return given().auth().oauth2(token).when().get(PATH).then();
  }

  private void consent(OAuthClient client, OAuthScope... scopes) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            consentRepository.recordUnion(user1.getId(), client.getId(), Set.of(scopes), true));
  }

  @Test
  void aConsentAlone_isListedWithoutSessions() {
    consent(carnet, OAuthScope.OPENID, OAuthScope.READ);

    list(getAccessToken(USER1))
        .statusCode(200)
        .header("Cache-Control", containsString("no-store"))
        .body("$", hasSize(1))
        .body("[0].clientId", equalTo(carnet.getClientId()))
        .body("[0].applicationName", equalTo("Carnet"))
        .body("[0].scopes", contains("OPENID", "READ"))
        .body("[0].remembered", equalTo(true))
        .body("[0].activeSessions", equalTo(0))
        .body("[0].authorizedAt", notNullValue())
        .body("[0].lastUsedAt", notNullValue());
  }

  @Test
  void anAccessWithoutAConsent_isListedAsNotRemembered_withTheUnionOfItsScopes() {
    testTokens.forApplication(user1, carnet.getClientId(), Set.of(OAuthScope.OPENID));
    testTokens.forApplication(user1, carnet.getClientId(), Set.of(OAuthScope.READ));
    // An access of the previous release holds every scope.
    testTokens.forApplication(user1, velo.getClientId(), null);

    ValidatableResponse response =
        list(getAccessToken(USER1)).statusCode(200).body("$", hasSize(2));

    response
        .body("find { it.clientId == '" + carnet.getClientId() + "' }.remembered", equalTo(false))
        .body("find { it.clientId == '" + carnet.getClientId() + "' }.activeSessions", equalTo(2))
        .body(
            "find { it.clientId == '" + carnet.getClientId() + "' }.scopes",
            contains("OPENID", "READ"))
        .body(
            "find { it.clientId == '" + velo.getClientId() + "' }.scopes",
            contains("OPENID", "PROFILE", "EMAIL", "READ", "PARTICIPATE", "CONTENT", "TEAM_ADMIN"));
  }

  @Test
  void aConsentAndTwoAccesses_areOneLine() {
    consent(carnet, OAuthScope.READ);
    testTokens.forApplication(user1, carnet.getClientId(), Set.of(OAuthScope.READ));
    testTokens.forApplication(user1, carnet.getClientId(), Set.of(OAuthScope.READ));

    list(getAccessToken(USER1))
        .statusCode(200)
        .body("$", hasSize(1))
        .body("[0].activeSessions", equalTo(2))
        .body("[0].remembered", equalTo(true));
  }

  @Test
  void aDeletedApplicationNotSweptYet_isNamedByItsClientId() {
    testTokens.forApplication(user1, "pdl_gone", Set.of(OAuthScope.READ));

    list(getAccessToken(USER1))
        .statusCode(200)
        .body("[0].clientId", equalTo("pdl_gone"))
        .body("[0].applicationName", equalTo("pdl_gone"));
  }

  @Test
  void theMostRecentlyUsedComesFirst() {
    consent(carnet, OAuthScope.READ);
    consent(velo, OAuthScope.READ);
    QuarkusTransaction.requiringNew()
        .run(() ->
            consentRepository
                .getEntityManager()
                .createNativeQuery(
                    "update oauth_consents set last_used_at = :t where oauth_client_id = :c")
                .setParameter("t", Instant.now().minus(Duration.ofDays(3)))
                .setParameter("c", carnet.getId())
                .executeUpdate());

    list(getAccessToken(USER1))
        .statusCode(200)
        .body("[0].clientId", equalTo(velo.getClientId()))
        .body("[1].clientId", equalTo(carnet.getClientId()));
  }

  @Test
  void theListNeverNamesTheOwnerNorASession() {
    consent(carnet, OAuthScope.READ);
    testTokens.forApplication(user1, carnet.getClientId(), Set.of(OAuthScope.READ));

    Set<String> keys =
        new HashSet<>(
            list(getAccessToken(USER1))
                .statusCode(200)
                .extract()
                .jsonPath()
                .<String, Object>getMap("[0]")
                .keySet());
    assertEquals(
        Set.of(
            "clientKind",
            "clientId",
            "applicationName",
            "scopes",
            "remembered",
            "authorizedAt",
            "lastUsedAt",
            "activeSessions"),
        keys);
  }

  @Test
  void itListsTheMembersOwnApplicationsOnly() {
    consent(carnet, OAuthScope.READ);

    list(getAccessToken(USER2)).statusCode(200).body("$", empty());
  }

  @Test
  void withdrawing_forgetsTheConsent_endsTheAccesses_andDeletesThePendingCodes() {
    consent(carnet, OAuthScope.READ);
    String applicationToken =
        testTokens.forApplication(user1, carnet.getClientId(), Set.of(OAuthScope.OPENID));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete(PATH + "/" + carnet.getClientId())
        .then()
        .statusCode(204);

    list(getAccessToken(USER1)).statusCode(200).body("$", empty());
    given()
        .auth()
        .oauth2(applicationToken)
        .when()
        .get("/api/oauth/userinfo")
        .then()
        .statusCode(401);
    assertEquals(0L, QuarkusTransaction.requiringNew().call(() -> consentRepository.count()));
    // Twice: nothing left.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete(PATH + "/" + carnet.getClientId())
        .then()
        .statusCode(404);
  }

  @Test
  void withdrawing_anotherApplication_touchesNothingOfTheOthers() {
    consent(carnet, OAuthScope.READ);
    consent(velo, OAuthScope.READ);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete(PATH + "/" + carnet.getClientId())
        .then()
        .statusCode(204);

    list(getAccessToken(USER1)).statusCode(200).body("$", hasSize(1));
  }

  @Test
  void withdrawing_anApplicationTheMemberNeverAuthorized_isNotFound_andTouchesNothing() {
    // user2 consented to velo: user1 withdrawing it finds nothing of their own.
    QuarkusTransaction.requiringNew()
        .run(() ->
            consentRepository.recordUnion(
                user2.getId(), velo.getId(), Set.of(OAuthScope.READ), true));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete(PATH + "/" + velo.getClientId())
        .then()
        .statusCode(404);

    assertEquals(1L, QuarkusTransaction.requiringNew().call(() -> consentRepository.count()));
  }

  @Test
  void anApplicationsOrADevicesToken_isRefused() {
    for (String token :
        new String[] {
          testTokens.forApplication(user1, carnet.getClientId(), null),
          testTokens.device(user1, "karoo")
        }) {
      given().auth().oauth2(token).when().get(PATH).then().statusCode(403);
      given()
          .auth()
          .oauth2(token)
          .when()
          .delete(PATH + "/" + carnet.getClientId())
          .then()
          .statusCode(403);
    }
  }

  @Test
  void needsASession() {
    given().when().get(PATH).then().statusCode(401);
    given().when().delete(PATH + "/" + carnet.getClientId()).then().statusCode(401);
  }
}
