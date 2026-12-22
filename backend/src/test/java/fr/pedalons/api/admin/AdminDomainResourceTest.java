package fr.pedalons.api.admin;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.repository.platform.DomainRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Creating a site (docs/LEDGER_*.md API-328): its hostname is stored as {@code DomainResolver} looks
 * it up, and a name that is taken or that no request can carry is refused — nothing corrects it
 * afterwards.
 */
@QuarkusTest
class AdminDomainResourceTest extends AbstractResourceTest {

  @Inject DomainRepository domainRepository;

  private String adminToken;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    adminToken =
        testTokens.site(dataService.createPlatformAdminUser("padmin-domains@example.com", "Admin"));
  }

  private ValidatableResponse create(String hostname) {
    return given()
        .auth()
        .oauth2(adminToken)
        .contentType(ContentType.JSON)
        .body(Map.of("domain", hostname, "name", "Club", "baseUrl", "https://club.example"))
        .when()
        .post("/api/admin/domains")
        .then();
  }

  private long domains() {
    return QuarkusTransaction.requiringNew().call(() -> domainRepository.count());
  }

  @Test
  void create_normalisesTheHostname_andTheSiteAnswersUnderIt() {
    create(" Club.Example ").statusCode(201).body("domain", equalTo("club.example"));

    given()
        .header("X-Forwarded-Host", "Club.example")
        .when()
        .get("/api/config")
        .then()
        .statusCode(200)
        .body("appName", equalTo("Club"));
  }

  @Test
  void create_acceptsALocalHostname() {
    create("club.localhost").statusCode(201);
    create("mon-club").statusCode(201);
  }

  @Test
  void create_refusesTheNameOfAnotherSite_deactivatedOrNot() {
    Domain other = dataService.createDomain("club.example", "Other", "https://club.example");

    create("Club.example").statusCode(409).body("code", equalTo("DOMAIN_ALIAS_HOSTNAME_EXISTS"));

    dataService.setDomainActive(other, false);
    create("club.example").statusCode(409).body("code", equalTo("DOMAIN_ALIAS_HOSTNAME_EXISTS"));
  }

  @Test
  void create_refusesTheNameOfAnAlias() {
    dataService.createDomainAlias("club.example", domain, team1, "Club", "https://club.example");

    create(" CLUB.example").statusCode(409).body("code", equalTo("DOMAIN_ALIAS_HOSTNAME_EXISTS"));
  }

  @Test
  void create_refusesWhatIsNotAHostname() {
    long before = domains();
    for (String bad :
        new String[] {
          "https://club.example",
          "club.example:8443",
          "club.example/equipe",
          "mon club.example",
          "club..example",
          ".club.example",
          "club.example.",
          "-club.example",
          "club_a.example"
        }) {
      create(bad).statusCode(400).body("code", equalTo("BAD_REQUEST"));
    }
    assertEquals(before, domains());
  }
}
