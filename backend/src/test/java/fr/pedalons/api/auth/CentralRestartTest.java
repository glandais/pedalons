package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * {@code GET /api/auth/central/restart} (docs/LEDGER_*.md API-291): the page of a dead e-mailed
 * link reads, from the link's {@code site} hint, where to start again on the team site it came
 * from — the site's root, never the path the request asked for.
 */
@QuarkusTest
class CentralRestartTest extends AbstractCentralSignInTest {

  private static final String RESTART = "/api/auth/central/restart";

  private Response restart(@Nullable String host, @Nullable String site, @Nullable String mode) {
    RequestSpecification spec = given();
    if (host != null) {
      spec = spec.header("X-Forwarded-Host", host);
    }
    if (site != null) {
      spec = spec.queryParam("site", site);
    }
    if (mode != null) {
      spec = spec.queryParam("mode", mode);
    }
    return spec.when().get(RESTART);
  }

  private String startUrl(String suffix) {
    return ALIAS_ORIGIN + "/api/auth/central/start?next=%2F" + suffix;
  }

  @Test
  void aUsableAlias_answersItsNameAndItsStartAtTheRoot() {
    restart(null, clientId(), null)
        .then()
        .statusCode(200)
        .header("Cache-Control", "no-store")
        .body("siteName", equalTo(ALIAS_NAME))
        .body("url", equalTo(startUrl("")));
  }

  @Test
  void modesRegisterAndForgot_arePassedOn() {
    restart(null, clientId(), "register")
        .then()
        .statusCode(200)
        .body("url", equalTo(startUrl("&mode=register")));
    restart(null, clientId(), "forgot")
        .then()
        .statusCode(200)
        .body("url", equalTo(startUrl("&mode=forgot")));
  }

  @Test
  void anyOtherMode_isDropped() {
    restart(null, clientId(), "admin").then().statusCode(200).body("url", equalTo(startUrl("")));
  }

  @Test
  void theUrlFollowsTheAliasAsItIsNow() {
    setAliasBaseUrl("https://club.localhost");

    restart(null, clientId(), null)
        .then()
        .statusCode(200)
        .body("url", equalTo("https://club.localhost/api/auth/central/start?next=%2F"));
  }

  @Test
  void noSite_isNotFound() {
    restart(null, null, null).then().statusCode(404);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "alias:0000000000000",
        "alias:",
        "alias:zzzzzzzzzzzzz",
        "pdl_0123456789abcdef0123456789abcdef",
        "https://evil.example",
        "not-a-client"
      })
  void aMalformedOrUnknownSite_isNotFound(String site) {
    restart(null, site, null).then().statusCode(404);
  }

  @Test
  void anInactiveAlias_isNotFound() {
    dataService.setDomainAliasActive(alias, false);

    restart(null, clientId(), null).then().statusCode(404);
  }

  @Test
  void anAliasWhoseBaseUrlDoesNotNameItsHost_isNotFound() {
    setAliasBaseUrl("http://elsewhere.localhost");

    restart(null, clientId(), null).then().statusCode(404);
  }

  @Test
  void anAliasOfAnotherDomain_isNotFound() {
    Domain other = dataService.createDomain("other.localhost", "Other", "http://other.localhost");
    User owner = dataService.createUser(other, "owner@other.example", "Owner");
    var otherTeam = dataService.createTeam(other, owner, "Other", "other-team", Visibility.PUBLIC);
    DomainAlias foreign =
        dataService.createDomainAlias(
            "other-club.localhost", other, otherTeam, "Foreign", "http://other-club.localhost");

    restart(null, "alias:" + TsidUtils.toString(foreign.getId()), null).then().statusCode(404);
  }

  @Test
  void onAnAlias_isRefused() {
    restart(ALIAS_HOST, clientId(), null)
        .then()
        .statusCode(403)
        .body("code", equalTo("SIGN_IN_ON_MAIN_SITE"));
  }
}
