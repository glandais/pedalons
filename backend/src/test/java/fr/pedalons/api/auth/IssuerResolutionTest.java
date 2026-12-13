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

  private String forge(String issuer, boolean legacy) {
    var claims =
        Jwt.claims()
            .issuer(issuer)
            .claim("userId", TsidUtils.toString(user1.getId()))
            .claim("domainId", TsidUtils.toString(domain.getId()))
            .groups("user")
            .expiresIn(600);
    if (!legacy) {
      claims.audience(Issuers.apiAudience(issuer));
      claims.claim("sid", TsidUtils.toString(testTokens.newSession(user1, null).getId()));
    }
    var jws = claims.jws().keyId(jwtKeys.signingKid());
    return (legacy ? jws : jws.type("at+jwt")).sign(jwtKeys.signingKey());
  }

  private static int status(String token) {
    return given().auth().oauth2(token).when().get(ME).then().extract().statusCode();
  }

  @Test
  void theDomainsOwnIssuerIsAccepted() {
    assertEquals(200, status(forge(Issuers.of(domain), false)));
  }

  @Test
  void anotherIssuerWithTheRightDomainIdIsAnonymous() {
    assertEquals(403, status(forge("https://elsewhere.example.org", false)));
  }

  @Test
  void theLegacyIssuerIsAccepted() {
    assertEquals(200, status(forge(Issuers.LEGACY, true)));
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

    assertEquals(200, status(forge(issuer, false)));
  }
}
