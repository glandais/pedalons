package fr.pedalons.api.admin;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The platform administration of a team's own domain (docs/LEDGER_*.md API-269): its base URL names
 * exactly its host, and disabling or deleting it ends what opened through its central sign-in.
 */
@QuarkusTest
class AdminDomainAliasResourceTest extends AbstractResourceTest {

  @Inject AuthSessionRepository sessionRepository;
  @Inject OAuthAuthorizationCodeRepository codeRepository;

  private User platformAdmin;
  private String base;
  private String adminToken;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    platformAdmin = dataService.createPlatformAdminUser("padmin-aliases@example.com", "Admin");
    base = "/api/admin/domains/" + TsidUtils.toString(domain.getId()) + "/aliases";
    adminToken = testTokens.site(platformAdmin);
  }

  private ValidatableResponse create(String hostname, String baseUrl) {
    return given()
        .auth()
        .oauth2(adminToken)
        .contentType(ContentType.JSON)
        .body(
            Map.of("hostname", hostname, "teamSlug", team1Slug, "name", "Club", "baseUrl", baseUrl))
        .when()
        .post(base)
        .then();
  }

  private ValidatableResponse update(DomainAlias alias, String baseUrl) {
    return given()
        .auth()
        .oauth2(adminToken)
        .contentType(ContentType.JSON)
        .body(Map.of("teamSlug", team1Slug, "name", "Club", "baseUrl", baseUrl))
        .when()
        .put(base + "/" + TsidUtils.toString(alias.getId()))
        .then();
  }

  private ValidatableResponse toggle(DomainAlias alias) {
    return given()
        .contentType(io.restassured.http.ContentType.JSON)
        .auth()
        .oauth2(adminToken)
        .when()
        .post(base + "/" + TsidUtils.toString(alias.getId()) + "/toggle-active")
        .then();
  }

  private ValidatableResponse delete(DomainAlias alias) {
    return given()
        .auth()
        .oauth2(adminToken)
        .when()
        .delete(base + "/" + TsidUtils.toString(alias.getId()))
        .then();
  }

  // --- The base URL names the host ---

  @Test
  void create_acceptsABaseUrlThatNamesTheHost() {
    create("club.example", "https://club.example").statusCode(201);
    create("pin.localhost", "http://pin.localhost:8190").statusCode(201);
  }

  @Test
  void create_refusesABaseUrlThatDoesNot() {
    for (String bad :
        new String[] {
          "https://other.example",
          "http://club.example",
          "https://club.example/equipe",
          "https://user@club.example",
          "club.example",
          "https://club.example?a=1"
        }) {
      create("club.example", bad)
          .statusCode(400)
          .body("code", equalTo("DOMAIN_ALIAS_BASE_URL_INVALID"));
    }
  }

  @Test
  void update_refusesABaseUrlThatDoesNotNameTheHost() {
    DomainAlias alias =
        dataService.createDomainAlias(
            "club.example", domain, team1, "Club", "https://club.example");

    update(alias, "https://club.example").statusCode(200);
    update(alias, "https://evil.example")
        .statusCode(400)
        .body("code", equalTo("DOMAIN_ALIAS_BASE_URL_INVALID"));
  }

  // --- Disabling and deleting end what the alias opened ---

  private String aliasCodeFor(DomainAlias alias, User user) {
    String code = TokenUtils.generateSecureToken();
    QuarkusTransaction.requiringNew()
        .run(() ->
            codeRepository.persist(
                new OAuthAuthorizationCode(
                    TokenUtils.hashToken(code),
                    "alias:" + TsidUtils.toString(alias.getId()),
                    "https://club.example/api/auth/central/callback",
                    "c".repeat(43),
                    domain.getId(),
                    codeRepository.getEntityManager().getReference(User.class, user.getId()),
                    Instant.now().plus(Duration.ofMinutes(2)))));
    return code;
  }

  private long liveSessions(DomainAlias alias) {
    return QuarkusTransaction.requiringNew()
        .call(() -> sessionRepository.count("aliasId = ?1 and revoked = false", alias.getId()));
  }

  private long codes(DomainAlias alias) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            codeRepository.count("clientId = ?1", "alias:" + TsidUtils.toString(alias.getId())));
  }

  private int statusOn(String host, String token) {
    var spec = given().auth().oauth2(token);
    if (host != null) {
      spec = spec.header("X-Forwarded-Host", host);
    }
    return spec.when().get("/api/users/me").statusCode();
  }

  @Test
  void disabling_revokesItsSessionsAndDeletesItsCodes_andTouchesNothingElse() {
    DomainAlias alias =
        dataService.createDomainAlias(
            "club.localhost", domain, team1, "Club", "http://club.localhost");
    DomainAlias other =
        dataService.createDomainAlias(
            "autre.localhost", domain, team1, "Autre", "http://autre.localhost");
    String onAlias = testTokens.forAlias(user1, alias.getId());
    String onOther = testTokens.forAlias(user1, other.getId());
    String onMain = testTokens.site(user1);
    aliasCodeFor(alias, user1);
    aliasCodeFor(other, user1);
    assertEquals(200, statusOn("club.localhost", onAlias));
    assertEquals(1, liveSessions(alias));

    toggle(alias).statusCode(200);

    assertEquals(0, liveSessions(alias));
    assertEquals(0, codes(alias));
    assertEquals(1, liveSessions(other));
    assertEquals(1, codes(other));
    assertEquals(200, statusOn("autre.localhost", onOther));
    assertEquals(200, statusOn(null, onMain));

    // Enabling again brings nothing back: the token names a revoked session.
    toggle(alias).statusCode(200);
    assertEquals(0, liveSessions(alias));
    assertEquals(401, statusOn("club.localhost", onAlias));
  }

  @Test
  void deleting_revokesItsSessionsAndDeletesItsCodes() {
    DomainAlias alias =
        dataService.createDomainAlias(
            "club.localhost", domain, team1, "Club", "http://club.localhost");
    String onAlias = testTokens.forAlias(user1, alias.getId());
    aliasCodeFor(alias, user1);
    assertEquals(200, statusOn("club.localhost", onAlias));

    delete(alias).statusCode(204);

    assertEquals(0, liveSessions(alias));
    assertEquals(0, codes(alias));
    // Revoked: dead on every host, the alias's own gone included.
    assertEquals(401, statusOn(null, onAlias));
  }

  // --- Creating a deleted alias again (docs/LEDGER_*.md API-326) ---

  private ValidatableResponse list(String aliasesPath) {
    return given().auth().oauth2(adminToken).when().get(aliasesPath).then().statusCode(200);
  }

  @Test
  void recreatingADeletedAlias_takesItsNameBackWithNothingOfItsFormerSettings() {
    String id =
        given()
            .auth()
            .oauth2(adminToken)
            .contentType(ContentType.JSON)
            .body(
                Map.of(
                    "hostname",
                    "club.localhost",
                    "teamSlug",
                    team1Slug,
                    "name",
                    "Ancien",
                    "baseUrl",
                    "http://club.localhost",
                    "androidFingerprints",
                    "AA:BB"))
            .when()
            .post(base)
            .then()
            .statusCode(201)
            .extract()
            .path("id");
    given().auth().oauth2(adminToken).when().delete(base + "/" + id).then().statusCode(204);
    list(base).body("size()", equalTo(0));

    given()
        .auth()
        .oauth2(adminToken)
        .contentType(ContentType.JSON)
        .body(
            Map.of(
                "hostname",
                "club.localhost",
                "teamSlug",
                team2Slug,
                "name",
                "Nouveau",
                "baseUrl",
                "http://club.localhost:8190"))
        .when()
        .post(base)
        .then()
        .statusCode(201)
        .body("id", equalTo(id))
        .body("pinnedTeamSlug", equalTo(team2Slug))
        .body("name", equalTo("Nouveau"))
        .body("baseUrl", equalTo("http://club.localhost:8190"))
        .body("androidFingerprints", nullValue())
        .body("active", equalTo(true));

    list(base).body("size()", equalTo(1)).body("[0].id", equalTo(id));
  }

  @Test
  void recreatingADeletedAlias_reopensNoneOfItsSessionsOrCodes() {
    DomainAlias alias =
        dataService.createDomainAlias(
            "club.localhost", domain, team1, "Club", "http://club.localhost");
    String before = testTokens.forAlias(user1, alias.getId());
    delete(alias).statusCode(204);
    // A callback in flight during the deletion opens its session just after the revocation.
    String escaped = testTokens.forAlias(user1, alias.getId());
    aliasCodeFor(alias, user1);
    assertEquals(1, liveSessions(alias));

    create("club.localhost", "http://club.localhost").statusCode(201);

    assertEquals(0, liveSessions(alias));
    assertEquals(0, codes(alias));
    assertEquals(401, statusOn("club.localhost", before));
    assertEquals(401, statusOn("club.localhost", escaped));
    // The alias itself is back in service.
    assertEquals(200, statusOn("club.localhost", testTokens.forAlias(user1, alias.getId())));
  }

  @Test
  void recreatingADeletedAlias_underAnotherSite_movesItThere() {
    Domain former =
        dataService.createDomain("ancien.localhost", "Ancien", "http://ancien.localhost");
    User formerAdmin = dataService.createUser(former, "former@example.com", "Former");
    Team formerTeam =
        dataService.createTeam(former, formerAdmin, "Club", "club", Visibility.PUBLIC);
    DomainAlias alias =
        dataService.createDomainAlias(
            "club.localhost", former, formerTeam, "Club", "http://club.localhost");
    String formerBase = "/api/admin/domains/" + TsidUtils.toString(former.getId()) + "/aliases";
    given()
        .auth()
        .oauth2(adminToken)
        .when()
        .delete(formerBase + "/" + TsidUtils.toString(alias.getId()))
        .then()
        .statusCode(204);

    create("club.localhost", "http://club.localhost")
        .statusCode(201)
        .body("domainId", equalTo(TsidUtils.toString(domain.getId())))
        .body("pinnedTeamSlug", equalTo(team1Slug));

    list(base).body("size()", equalTo(1));
    list(formerBase).body("size()", equalTo(0));
  }

  @Test
  void create_refusesANameAnAliasStillHolds() {
    create("club.localhost", "http://club.localhost").statusCode(201);
    create("club.localhost", "http://club.localhost")
        .statusCode(409)
        .body("code", equalTo("DOMAIN_ALIAS_HOSTNAME_EXISTS"));
  }
}
