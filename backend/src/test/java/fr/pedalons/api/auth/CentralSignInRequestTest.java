package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * {@code GET} and {@code POST /api/auth/central/authorize}, on the main site (docs/LEDGER_*.md
 * API-269).
 */
@QuarkusTest
class CentralSignInRequestTest extends AbstractCentralSignInTest {

  private ValidatableResponse read(String clientId, String state, String challenge, String method) {
    var spec = given();
    if (clientId != null) {
      spec = spec.queryParam("client_id", clientId);
    }
    if (state != null) {
      spec = spec.queryParam("state", state);
    }
    if (challenge != null) {
      spec = spec.queryParam("code_challenge", challenge);
    }
    if (method != null) {
      spec = spec.queryParam("code_challenge_method", method);
    }
    return spec.when().get(AUTHORIZE).then();
  }

  private ValidatableResponse readOk(Started s) {
    return read(clientId(), s.state(), s.challenge(), "S256");
  }

  // --- Reading ---

  @Test
  void read_onTheMainSite_isAnonymous_andNamesTheSiteAndWhereCancelGoes() {
    Started s = start("/");

    readOk(s)
        .statusCode(200)
        .header("Cache-Control", "no-store")
        .body("siteName", equalTo(ALIAS_NAME))
        .body("siteHost", equalTo(ALIAS_HOST))
        .body(
            "cancelUri",
            equalTo(ALIAS_ORIGIN + CALLBACK + "?error=access_denied&state=" + s.state()));
  }

  @Test
  void read_onAnAlias_isRefused() {
    Started s = start("/");

    given()
        .header("X-Forwarded-Host", ALIAS_HOST)
        .queryParam("client_id", clientId())
        .queryParam("state", s.state())
        .queryParam("code_challenge", s.challenge())
        .queryParam("code_challenge_method", "S256")
        .when()
        .get(AUTHORIZE)
        .then()
        .statusCode(403)
        .body("code", equalTo("SIGN_IN_ON_MAIN_SITE"));
  }

  @Test
  void read_refusesWhatNamesNoUsableAlias() {
    Started s = start("/");
    String state = s.state();
    String challenge = s.challenge();

    read(null, state, challenge, "S256").statusCode(400);
    read("pdl_0123456789abcdef0123456789abcdef", state, challenge, "S256")
        .statusCode(400)
        .body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));
    read("alias:0000000000000", state, challenge, "S256")
        .statusCode(400)
        .body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));
    read("alias:short", state, challenge, "S256").statusCode(400);

    read(clientId(), state.substring(1), challenge, "S256")
        .statusCode(400)
        .body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));
    read(clientId(), state, challenge.substring(1), "S256").statusCode(400);
    read(clientId(), state, null, "S256").statusCode(400);
    read(clientId(), state, challenge, "plain")
        .statusCode(400)
        .body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));
    read(clientId(), state, challenge, null).statusCode(400);
  }

  @Test
  void read_refusesAnInactiveAlias_aDeletedOne_andOneWhoseBaseUrlIsUnusable() {
    Started s = start("/");

    dataService.setDomainAliasActive(alias, false);
    readOk(s).statusCode(400).body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));

    dataService.setDomainAliasActive(alias, true);
    readOk(s).statusCode(200);

    setAliasBaseUrl("https://elsewhere.example");
    readOk(s).statusCode(400).body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));

    setAliasBaseUrl(ALIAS_ORIGIN);
    QuarkusTransaction.requiringNew()
        .run(() -> aliasRepository.findById(alias.getId()).setDeleted(true));
    readOk(s).statusCode(400).body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));
  }

  @Test
  void read_refusesTheAliasOfAnotherDomain_likeAnUnknownOne() {
    Domain other = dataService.createDomain("other.localhost", "Other", "http://other.localhost");
    User owner = dataService.createUser(other, "owner@other.example", "Owner");
    var otherTeam = dataService.createTeam(other, owner, "Other", "other-team", Visibility.PUBLIC);
    DomainAlias foreign =
        dataService.createDomainAlias(
            "other-club.localhost", other, otherTeam, "Foreign", "http://other-club.localhost");
    Started s = start("/");

    read(
            "alias:" + fr.pedalons.common.TsidUtils.toString(foreign.getId()),
            s.state(),
            s.challenge(),
            "S256")
        .statusCode(400)
        .body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));
  }

  // --- Issuing ---

  @Test
  void issue_requiresASignedInMember() {
    Started s = start("/");

    given()
        .contentType(ContentType.JSON)
        .body(issueBody(s))
        .when()
        .post(AUTHORIZE)
        .then()
        .statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {AuthSession.OAUTH_CLIENT_PREFIX + "Mon appli", "karoo"})
  void issue_refusesAnApplicationAndADevice(String client) {
    Started s = start("/");

    issue(testTokens.device(user1, client), issueBody(s)).then().statusCode(403);
    assertEquals(0, codeCount());
  }

  @Test
  void issue_onAnAlias_isRefused() {
    Started s = start("/");

    given()
        .header("X-Forwarded-Host", ALIAS_HOST)
        .auth()
        .oauth2(testTokens.site(user1))
        .contentType(ContentType.JSON)
        .body(issueBody(s))
        .when()
        .post(AUTHORIZE)
        .then()
        .statusCode(403)
        .body("code", equalTo("SIGN_IN_ON_MAIN_SITE"));
  }

  @Test
  void issue_answersTheCallbackWithACodeTheStateAndTheIssuer() {
    Started s = start("/sorties/x");

    String redirectUri =
        issue(testTokens.site(user1), issueBody(s))
            .then()
            .statusCode(200)
            .header("Cache-Control", "no-store")
            .extract()
            .path("redirectUri");

    assertTrue(redirectUri.startsWith(ALIAS_ORIGIN + CALLBACK + "?code="), redirectUri);
    Map<String, String> q = query(redirectUri);
    assertEquals(s.state(), q.get("state"));
    assertEquals(issuer(), q.get("iss"));

    OAuthAuthorizationCode row =
        QuarkusTransaction.requiringNew().call(() -> codeRepository.listAll().getFirst());
    assertEquals(TokenUtils.hashToken(q.get("code")), row.getCodeHash());
    assertEquals(clientId(), row.getClientId());
    assertEquals(ALIAS_ORIGIN + CALLBACK, row.getRedirectUri());
    assertEquals(s.challenge(), row.getCodeChallenge());
    assertNull(row.getScope());
    assertNull(row.getNonce());
    long seconds = Duration.between(Instant.now(), row.getExpiresAt()).toSeconds();
    assertTrue(seconds > 100 && seconds <= 120, "expires in " + seconds + "s");
  }

  @Test
  void issue_rejectsAMalformedRequest() {
    Started s = start("/");
    Map<String, Object> body = issueBody(s);
    body.put("codeChallengeMethod", "plain");

    issue(testTokens.site(user1), body)
        .then()
        .statusCode(400)
        .body("code", equalTo("CENTRAL_SIGN_IN_INVALID"));
    assertEquals(0, codeCount());
  }

  @Test
  void issue_aSecondTimeForTheSameMemberAndAlias_replacesTheFirstCode_andOnlyThat() {
    Started s = start("/");

    String first = issueCodeFor(user1, s);
    String otherMemberCode = issueCodeFor(user2, s);
    // Another alias of the same member: written by hand, a second alias needs its own start.
    String otherAliasCode = insertCode(user1, "alias:0000000000abc", s.challenge());
    assertEquals(3, codeCount());

    String second = issueCodeFor(user1, s);

    List<String> hashes =
        QuarkusTransaction.requiringNew()
            .call(() -> codeRepository.listAll().stream().map(c -> c.getCodeHash()).toList());
    assertEquals(3, hashes.size());
    assertFalse(hashes.contains(TokenUtils.hashToken(first)));
    assertTrue(hashes.contains(TokenUtils.hashToken(second)));
    assertTrue(hashes.contains(TokenUtils.hashToken(otherMemberCode)));
    assertTrue(hashes.contains(TokenUtils.hashToken(otherAliasCode)));
  }
}
