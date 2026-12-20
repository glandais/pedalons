package fr.pedalons.api.admin;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The platform admin's list and moderation of the declared OAuth applications (docs/LEDGER_*.md
 * API-201): every domain, the owner shown (a platform admin is not a non-member, API-144), and a
 * deletion that ends the accesses.
 */
@QuarkusTest
class AdminOAuthClientResourceTest extends AbstractResourceTest {

  private static final String BASE = "/api/admin/oauth-clients";
  private static final String REDIRECT = "https://app.example.org/callback";

  @Inject TestOAuthClients clients;
  @Inject AuthSessionRepository authSessionRepository;

  private User platformAdmin;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    platformAdmin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
  }

  private io.restassured.specification.RequestSpecification asAdmin() {
    return given().auth().oauth2(testTokens.site(platformAdmin));
  }

  @Test
  void list_coversEveryDomain_withTheOwner_andFilters() {
    OAuthClient mine = clients.declare(user1, "Carnet", REDIRECT);
    Domain other =
        dataService.createDomain("other.example.com", "Other", "https://other.example.com");
    User foreign = dataService.createUser(other, "foreign@example.com", "Foreign");
    OAuthClient theirs = clients.declare(foreign, "Tableau", REDIRECT);
    testTokens.newSession(user2, AuthSession.OAUTH_CLIENT_PREFIX + mine.getClientId());

    asAdmin()
        .when()
        .get(BASE)
        .then()
        .statusCode(200)
        .body("total", equalTo(2))
        .body("items.name", containsInAnyOrder("Carnet", "Tableau"))
        .body("items.find { it.name == 'Carnet' }.ownerEmail", equalTo(user1.getEmail()))
        .body(
            "items.find { it.name == 'Carnet' }.ownerDisplayName", equalTo(user1.getDisplayName()))
        .body("items.find { it.name == 'Carnet' }.authorizedMembers", equalTo(1))
        .body("items.find { it.name == 'Tableau' }.domainName", equalTo("other.example.com"));

    asAdmin()
        .queryParam("domainId", TsidUtils.toString(other.getId()))
        .when()
        .get(BASE)
        .then()
        .body("total", equalTo(1))
        .body("items[0].clientId", equalTo(theirs.getClientId()));
    asAdmin()
        .queryParam("search", mine.getClientId())
        .when()
        .get(BASE)
        .then()
        .body("items.name", contains("Carnet"));
    asAdmin()
        .queryParam("search", "FOREIGN@")
        .when()
        .get(BASE)
        .then()
        .body("items.name", contains("Tableau"));
    asAdmin()
        .queryParam("search", "tabl")
        .when()
        .get(BASE)
        .then()
        .body("items.name", contains("Tableau"));
    asAdmin().queryParam("search", "%").when().get(BASE).then().body("total", equalTo(0));
    asAdmin()
        .queryParam("size", 1)
        .queryParam("page", 1)
        .when()
        .get(BASE)
        .then()
        .body("items", hasSize(1))
        .body("total", equalTo(2));
  }

  @Test
  void delete_endsTheAccesses_andLeavesTheOwnersList() {
    OAuthClient client = clients.declare(user1, "Carnet", REDIRECT);
    AuthSession session =
        testTokens.newSession(user2, AuthSession.OAUTH_CLIENT_PREFIX + client.getClientId());

    asAdmin().when().delete(BASE + "/" + TsidUtils.toString(client.getId())).then().statusCode(204);

    assertTrue(
        QuarkusTransaction.requiringNew()
            .call(() -> authSessionRepository.findById(session.getId()).isRevoked()));
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/users/me/oauth-clients")
        .then()
        .body("items", hasSize(0));
    asAdmin().when().delete(BASE + "/" + TsidUtils.toString(client.getId())).then().statusCode(404);
  }

  @Test
  void unknownOrMalformedId_isNotFound() {
    asAdmin().when().delete(BASE + "/0abc").then().statusCode(404);
    asAdmin().when().delete(BASE + "/not-a-tsid!").then().statusCode(404);
  }

  @Test
  void anOrdinaryMember_andAnApplicationOfAnAdmin_areRefused() {
    given().auth().oauth2(getAccessToken(USER1)).when().get(BASE).then().statusCode(403);
    given()
        .auth()
        .oauth2(testTokens.device(platformAdmin, AuthSession.OAUTH_CLIENT_PREFIX + "pdl_x"))
        .when()
        .get(BASE)
        .then()
        .statusCode(403);
    assertEquals(
        403,
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .when()
            .delete(BASE + "/0abc")
            .then()
            .extract()
            .statusCode());
  }

  @Test
  void unregistered_listsTheBuiltInClientWithItsMembers_andCutsOneDomainOnly() {
    String deviceClient = AuthSession.OAUTH_CLIENT_PREFIX + "pedalons:mcp";
    AuthSession first = testTokens.newSession(user1, deviceClient);
    AuthSession second = testTokens.newSession(user2, deviceClient);
    testTokens.newSession(user1, deviceClient);
    String domainId = TsidUtils.toString(domain.getId());

    asAdmin()
        .queryParam("domainId", domainId)
        .when()
        .get(BASE + "/unregistered")
        .then()
        .statusCode(200)
        .body("total", equalTo(1))
        .body("items[0].clientId", equalTo("pedalons:mcp"))
        .body("items[0].name", equalTo("Pédalons MCP"))
        .body("items[0].clientKind", equalTo("BUILTIN"))
        .body("items[0].authorizedMembers", equalTo(2))
        .body("items[0].domainId", equalTo(domainId));

    // Another domain's access to the same client is left alone.
    Domain other =
        dataService.createDomain("other.example.org", "Other", "https://other.example.org");
    User foreign = dataService.createUser(other, "foreign@example.org", "Foreign");
    AuthSession foreignSession = testTokens.newSession(foreign, deviceClient);

    asAdmin()
        .contentType("application/json")
        .body(java.util.Map.of("domainId", domainId, "clientId", "pedalons:mcp"))
        .when()
        .post(BASE + "/unregistered/revoke")
        .then()
        .statusCode(204);

    QuarkusTransaction.requiringNew()
        .run(() -> {
          assertTrue(authSessionRepository.findById(first.getId()).isRevoked());
          assertTrue(authSessionRepository.findById(second.getId()).isRevoked());
          assertEquals(false, authSessionRepository.findById(foreignSession.getId()).isRevoked());
        });
  }

  @Test
  void unregistered_aClientIdWithoutAColon_isNotFound_andAMemberOrAnApplicationIsRefused() {
    String domainId = TsidUtils.toString(domain.getId());
    asAdmin()
        .contentType("application/json")
        .body(
            java.util.Map.of(
                "domainId", domainId, "clientId", "pdl_00000000000000000000000000000000"))
        .when()
        .post(BASE + "/unregistered/revoke")
        .then()
        .statusCode(404);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(BASE + "/unregistered")
        .then()
        .statusCode(403);
    given()
        .auth()
        .oauth2(testTokens.device(platformAdmin, AuthSession.OAUTH_CLIENT_PREFIX + "pdl_x"))
        .contentType("application/json")
        .body(java.util.Map.of("domainId", domainId, "clientId", "pedalons:mcp"))
        .when()
        .post(BASE + "/unregistered/revoke")
        .then()
        .statusCode(403);
  }
}
