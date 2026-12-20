package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.JwtKeys;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.smallrye.jwt.build.Jwt;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The token's issuer is checked against the site's URL after the database is read (docs/LEDGER_*.md
 * API-268): a mismatch is an anonymous caller, a 403 where the member is required, never a 401 that
 * would unpair a device.
 */
@QuarkusTest
class IssuerResolutionTest extends AbstractResourceTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private static final String ME = "/api/users/me";

  @Inject JwtKeys jwtKeys;
  @Inject EntityManager em;

  private String forge(String issuer) {
    return Jwt.claims()
        .issuer(issuer)
        .audience(Issuers.apiAudience(issuer))
        .claim("sid", TsidUtils.toString(testTokens.newSession(user1, null).getId()))
        .claim("userId", TsidUtils.toString(user1.getId()))
        .claim("domainId", TsidUtils.toString(domain.getId()))
        .groups("user")
        .expiresIn(600)
        .jws()
        .keyId(jwtKeys.signingKid())
        .type("at+jwt")
        .sign(jwtKeys.signingKey());
  }

  private static int status(String token) {
    return given().auth().oauth2(token).when().get(ME).then().extract().statusCode();
  }

  private static final String ALIAS_HOST = "club.localhost";
  private static final String ALIAS_URL = "http://club.localhost";

  /** An alias of the default domain, pinned on team1, as a team's own domain is. */
  private void createAlias() {
    dataService.createDomainAlias(ALIAS_HOST, domain, team1, "Club Exemple", ALIAS_URL);
  }

  private static int statusOnAlias(String token) {
    return given()
        .header("X-Forwarded-Host", ALIAS_HOST)
        .auth()
        .oauth2(token)
        .when()
        .get(ME)
        .then()
        .extract()
        .statusCode();
  }

  @Test
  void theDomainsOwnIssuerIsAccepted() {
    assertEquals(200, status(forge(Issuers.of(domain))));
  }

  @Test
  void anotherIssuerWithTheRightDomainIdIsAnonymous() {
    assertEquals(403, status(forge("https://elsewhere.example.org")));
  }

  @Test
  void thePreviousIssuerIsRefused() {
    // Not a URL: refused by AccessTokenVerifier before the database is read (docs/LEDGER_*.md
    // API-273).
    assertEquals(401, status(forge("pedalons")));
  }

  @Test
  void aTrailingSlashInTheBaseUrlIsNormalised() {
    String issuer = Issuers.of(domain);
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createQuery("update Domain d set d.baseUrl = :url where d.id = :id")
                .setParameter("url", domain.getBaseUrl() + "/")
                .setParameter("id", domain.getId())
                .executeUpdate());

    assertEquals(200, status(forge(issuer)));
  }

  @Test
  void onAnAliasTheParentsIssuerIsAccepted() {
    createAlias();
    // A token of the site names the parent domain: every host of the domain accepts it.
    assertEquals(200, statusOnAlias(forge(Issuers.of(domain))));
    assertEquals(200, statusOnAlias(testTokens.site(user1)));
  }

  @Test
  void anIssuerNamingTheAliasItselfIsAnonymous() {
    createAlias();
    // The backend never signs the alias's URL as an issuer: it is as foreign as any other.
    assertEquals(403, statusOnAlias(forge(ALIAS_URL)));
  }
}
