package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.mailer.MockMailbox;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The return that survives an e-mailed link (docs/LEDGER_*.md API-269): a sign-up or a password
 * reset started from a team's site answers {@code continueTo} once its link is followed, whatever
 * the device.
 */
@QuarkusTest
class CentralReturnTest extends AbstractCentralSignInTest {

  private static final String PASSWORD = "a-long-enough-password";

  @Inject MockMailbox mailbox;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    mailbox.clear();
  }

  private Map<String, Object> returnTo(String clientId, String next) {
    Map<String, Object> r = new HashMap<>();
    r.put("clientId", clientId);
    if (next != null) {
      r.put("next", next);
    }
    return r;
  }

  private String tokenFromMailTo(String email, String marker) {
    String body = mailbox.getMailsSentTo(email).getLast().getText();
    int start = body.indexOf(marker);
    assertTrue(start >= 0, "no link in the mail to " + email);
    start += marker.length();
    int end = start;
    while (end < body.length()
        && (Character.isLetterOrDigit(body.charAt(end))
            || body.charAt(end) == '-'
            || body.charAt(end) == '_')) {
      end++;
    }
    return body.substring(start, end);
  }

  private void register(String email, Map<String, Object> back) {
    Map<String, Object> body = new HashMap<>();
    body.put("email", email);
    body.put("displayName", "Nouveau");
    body.put("acceptTerms", true);
    if (back != null) {
      body.put("returnTo", back);
    }
    given()
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post("/api/auth/register")
        .then()
        .statusCode(200);
  }

  private ValidatableResponse activate(String email) {
    String token = tokenFromMailTo(email, "/verify-email?token=");
    return given()
        .contentType(ContentType.JSON)
        .body(Map.of("token", token, "password", PASSWORD))
        .when()
        .post("/api/auth/verify-email")
        .then()
        .statusCode(200);
  }

  private void forgot(String email, Map<String, Object> back) {
    Map<String, Object> body = new HashMap<>();
    body.put("email", email);
    if (back != null) {
      body.put("returnTo", back);
    }
    given()
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post("/api/auth/forgot-password")
        .then()
        .statusCode(200);
  }

  private ValidatableResponse reset(String email) {
    String token = tokenFromMailTo(email, "/reset-password?token=");
    return given()
        .contentType(ContentType.JSON)
        .body(Map.of("token", token, "newPassword", PASSWORD))
        .when()
        .post("/api/auth/reset-password")
        .then()
        .statusCode(200);
  }

  private String startUrl(String path) {
    return ALIAS_ORIGIN + "/api/auth/central/start?next=" + enc(path);
  }

  // --- Sign-up ---

  @Test
  void signUp_fromAnAlias_continuesOnThatAlias_andTheLinkPointsAtTheMainSite() {
    register("neuf@example.com", returnTo(clientId(), "/invitation?token=T_inv"));

    String mail = mailbox.getMailsSentTo("neuf@example.com").getLast().getText();
    assertTrue(mail.contains(issuer() + "/verify-email?token="), mail);

    activate("neuf@example.com")
        .body("continueTo.siteName", equalTo(ALIAS_NAME))
        .body("continueTo.url", equalTo(startUrl("/invitation?token=T_inv")));
  }

  @Test
  void signUp_withoutAReturn_hasNoContinuation() {
    register("neuf@example.com", null);

    activate("neuf@example.com").body("continueTo", nullValue());
  }

  @Test
  void signUp_withADangerousPath_continuesOnTheRoot() {
    register("neuf@example.com", returnTo(clientId(), "//evil.example"));

    activate("neuf@example.com").body("continueTo.url", equalTo(startUrl("/")));
  }

  @Test
  void signUp_withAnUnusableReturn_isAcceptedAndHasNoContinuation() {
    Domain other = dataService.createDomain("other.localhost", "Other", "http://other.localhost");
    User owner = dataService.createUser(other, "owner@other.example", "Owner");
    var otherTeam = dataService.createTeam(other, owner, "Other", "other-team", Visibility.PUBLIC);
    DomainAlias foreign =
        dataService.createDomainAlias(
            "other-club.localhost", other, otherTeam, "Foreign", "http://other-club.localhost");
    DomainAlias inactive =
        dataService.createDomainAlias(
            "off.localhost", domain, team1, "Off", "http://off.localhost");
    dataService.setDomainAliasActive(inactive, false);
    DomainAlias unusable =
        dataService.createDomainAlias(
            "bad.localhost", domain, team1, "Bad", "http://elsewhere.localhost");

    String[] clients = {
      "alias:" + TsidUtils.toString(foreign.getId()),
      "alias:" + TsidUtils.toString(inactive.getId()),
      "alias:" + TsidUtils.toString(unusable.getId()),
      "alias:0000000000000",
      "pdl_0123456789abcdef0123456789abcdef",
      "not-a-client"
    };
    for (int i = 0; i < clients.length; i++) {
      String email = "neuf" + i + "@example.com";
      register(email, returnTo(clients[i], "/"));
      activate(email).body("continueTo", nullValue());
    }
  }

  @Test
  void signUp_withAnAliasDisabledBeforeTheLinkIsFollowed_hasNoContinuation() {
    register("neuf@example.com", returnTo(clientId(), "/"));
    dataService.setDomainAliasActive(alias, false);

    activate("neuf@example.com").body("continueTo", nullValue());
  }

  // --- Password reset ---

  @Test
  void passwordReset_fromAnAlias_continuesOnThatAlias() {
    dataService.createVerifiedUser(domain, "oubli@example.com", "Oubli");

    forgot("oubli@example.com", returnTo(clientId(), "/sorties/x"));

    String mail = mailbox.getMailsSentTo("oubli@example.com").getLast().getText();
    assertTrue(mail.contains(issuer() + "/reset-password?token="), mail);
    reset("oubli@example.com")
        .body("continueTo.siteName", equalTo(ALIAS_NAME))
        .body("continueTo.url", equalTo(startUrl("/sorties/x")));
  }

  @Test
  void passwordReset_withoutAReturn_orWithAnUnusableOne_hasNoContinuation() {
    dataService.createVerifiedUser(domain, "oubli@example.com", "Oubli");
    forgot("oubli@example.com", null);
    reset("oubli@example.com").body("continueTo", nullValue());

    forgot("oubli@example.com", returnTo("alias:0000000000000", "/"));
    reset("oubli@example.com").body("continueTo", nullValue());
  }

  @Test
  void passwordReset_withAnAliasDisabledMeanwhile_hasNoContinuation() {
    dataService.createVerifiedUser(domain, "oubli@example.com", "Oubli");
    forgot("oubli@example.com", returnTo(clientId(), "/"));
    dataService.setDomainAliasActive(alias, false);

    reset("oubli@example.com").body("continueTo", nullValue());
  }

  // --- The site hint on the e-mailed link (docs/LEDGER_*.md API-291) ---

  private String linkIn(String email, String marker) {
    String body = mailbox.getMailsSentTo(email).getLast().getText();
    int start = body.indexOf(marker);
    assertTrue(start >= 0, "no link in the mail to " + email);
    int end = start;
    while (end < body.length() && !Character.isWhitespace(body.charAt(end))) {
      end++;
    }
    return body.substring(start, end).replace("&amp;", "&");
  }

  @Test
  void signUp_fromAnAlias_theLinkNamesTheSite_neverThePath() {
    register("neuf@example.com", returnTo(clientId(), "/invitation?token=T_inv"));

    String link = linkIn("neuf@example.com", issuer() + "/verify-email?token=");
    assertTrue(link.endsWith("&site=" + enc(clientId())), link);
    assertFalse(link.contains("invitation"), link);
    assertFalse(link.contains("T_inv"), link);
  }

  @Test
  void passwordReset_fromAnAlias_theLinkNamesTheSite() {
    dataService.createVerifiedUser(domain, "oubli@example.com", "Oubli");
    forgot("oubli@example.com", returnTo(clientId(), "/sorties/x"));

    String link = linkIn("oubli@example.com", issuer() + "/reset-password?token=");
    assertTrue(link.endsWith("&site=" + enc(clientId())), link);
    assertFalse(link.contains("sorties"), link);
  }

  @Test
  void withoutAReturn_orWithAnUnusableOne_theLinkNamesNoSite() {
    register("sans@example.com", null);
    assertFalse(linkIn("sans@example.com", "/verify-email?token=").contains("site="));

    register("faux@example.com", returnTo("alias:0000000000000", "/"));
    assertFalse(linkIn("faux@example.com", "/verify-email?token=").contains("site="));

    dataService.createVerifiedUser(domain, "oubli@example.com", "Oubli");
    forgot("oubli@example.com", null);
    assertFalse(linkIn("oubli@example.com", "/reset-password?token=").contains("site="));
  }

  @Test
  void theSiteHint_neverReplacesTheToken_aSuccessContinuesOnThePathOfTheToken() {
    register("neuf@example.com", returnTo(clientId(), "/sorties/x"));
    // The hint names the site; the path still comes from the token alone.
    activate("neuf@example.com").body("continueTo.url", equalTo(startUrl("/sorties/x")));
  }

  @Test
  void aPasswordSignIn_neverCarriesAContinuation() {
    User user = dataService.createVerifiedUser(domain, "mdp@example.com", "Mdp");
    user.setPasswordHash(BcryptUtil.bcryptHash(PASSWORD.toCharArray()));
    dataService.updateUser(user);

    given()
        .contentType(ContentType.JSON)
        .body(Map.of("email", "mdp@example.com", "password", PASSWORD))
        .when()
        .post("/api/auth/login")
        .then()
        .statusCode(200)
        .body("continueTo", nullValue());
  }
}
