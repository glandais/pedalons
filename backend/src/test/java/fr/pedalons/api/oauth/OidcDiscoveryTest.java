package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

import fr.pedalons.api.AbstractResourceTest;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The two discovery documents, at the root of the host (docs/LEDGER_*.md API-268). */
@QuarkusTest
class OidcDiscoveryTest extends AbstractResourceTest {

  private static final String OPENID = "/.well-known/openid-configuration";
  private static final String RFC8414 = "/.well-known/oauth-authorization-server";
  private static final String ISSUER = "http://localhost:5173";

  @jakarta.inject.Inject fr.pedalons.service.oauth.ClientMetadataDocuments documents;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @Test
  void bothDocumentsAnswerWithoutAToken_withTheDomainsEndpoints() {
    for (String path : new String[] {OPENID, RFC8414}) {
      given()
          .when()
          .get(path)
          .then()
          .statusCode(200)
          .header("Cache-Control", "public, max-age=3600")
          .body("issuer", equalTo(ISSUER))
          .body("authorization_endpoint", equalTo(ISSUER + "/oauth/authorize"))
          .body("token_endpoint", equalTo(ISSUER + "/api/oauth/token"))
          .body("userinfo_endpoint", equalTo(ISSUER + "/api/oauth/userinfo"))
          .body("jwks_uri", equalTo(ISSUER + "/api/oauth/jwks"))
          .body("revocation_endpoint", equalTo(ISSUER + "/api/oauth/revoke"))
          .body(
              "scopes_supported",
              contains(
                  "openid", "profile", "email", "read", "participate", "content", "team_admin"))
          .body("prompt_values_supported", contains("none", "login", "consent"))
          .body("claims_supported", hasItem("auth_time"))
          .body("code_challenge_methods_supported", contains("S256"))
          .body("id_token_signing_alg_values_supported", contains("RS256"))
          .body("request_uri_parameter_supported", equalTo(false))
          .body("authorization_response_iss_parameter_supported", equalTo(true))
          .body("client_id_metadata_document_supported", equalTo(true));
    }
  }

  @Test
  void clientIdMetadataDocumentSupported_followsTheSetting() {
    documents.setEnabledForTest(false);
    try {
      given()
          .when()
          .get(OPENID)
          .then()
          .statusCode(200)
          .body("client_id_metadata_document_supported", equalTo(false));
    } finally {
      documents.setEnabledForTest(null);
    }
  }

  @Test
  void theTwoDocumentsAreTheSame() {
    String first = given().when().get(OPENID).then().statusCode(200).extract().asString();
    String second = given().when().get(RFC8414).then().statusCode(200).extract().asString();
    org.junit.jupiter.api.Assertions.assertEquals(first, second);
  }

  @Test
  void anotherDomainHasItsOwnIssuer() {
    dataService.createDomain("other.example.com", "Other", "https://Other.example.com/");

    given()
        .header("X-Forwarded-Host", "other.example.com")
        .when()
        .get(OPENID)
        .then()
        .statusCode(200)
        .body("issuer", equalTo("https://other.example.com"))
        .body("jwks_uri", equalTo("https://other.example.com/api/oauth/jwks"));
  }

  @Test
  void anAliasAnswersWithItsParentsIssuer() {
    dataService.createDomainAlias(
        "club.localhost", domain, team1, "Club Exemple", "http://club.localhost");

    for (String path : new String[] {OPENID, RFC8414}) {
      given()
          .header("X-Forwarded-Host", "club.localhost")
          .when()
          .get(path)
          .then()
          .statusCode(200)
          .body("issuer", equalTo(ISSUER))
          .body("token_endpoint", equalTo(ISSUER + "/api/oauth/token"))
          .body("jwks_uri", equalTo(ISSUER + "/api/oauth/jwks"));
    }
  }

  @Test
  void anUnknownHostIsNotFound() {
    given()
        .header("X-Forwarded-Host", "nobody.example.com")
        .when()
        .get(OPENID)
        .then()
        .statusCode(404);
  }
}
