package fr.pedalons.api.admin;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.user.User;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class AdminUserResourceTest extends AbstractResourceTest {

  private User platformAdmin;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    platformAdmin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
  }

  private void assignRole(User target, String roleJson, int expectedStatus) {
    given()
        .auth()
        .oauth2(testTokens.site(platformAdmin))
        .contentType("application/json")
        .body("{\"role\": " + roleJson + "}")
        .when()
        .put("/api/admin/users/" + TsidUtils.toString(target.getId()) + "/platform-role")
        .then()
        .statusCode(expectedStatus);
  }

  @Test
  void anAdminCannotRemoveTheirOwnRole() {
    // The UI disables the button: the server is the rule, not the button.
    assignRole(platformAdmin, "null", 403);

    given()
        .auth()
        .oauth2(testTokens.site(platformAdmin))
        .when()
        .get("/api/admin/users/" + TsidUtils.toString(platformAdmin.getId()))
        .then()
        .statusCode(200)
        .body("platformRole", equalTo("PLATFORM_ADMIN"));
  }

  @Test
  void anAdminGrantsAndRemovesSomeoneElsesRole() {
    assignRole(user1, "\"PLATFORM_ADMIN\"", 200);
    assignRole(user1, "null", 200);
  }

  /** docs/LEDGER_*.md API-313. */
  @Test
  void searchIgnoresCaseAndAccents_inNamesAndEmails() {
    User etienne = dataService.createUser("velo@example.com", "Étienne");

    for (String search : new String[] {"etienne", "ÉTIENNE", "Velo@", "vélo@"}) {
      given()
          .auth()
          .oauth2(testTokens.site(platformAdmin))
          .queryParam("search", search)
          .when()
          .get("/api/admin/users")
          .then()
          .statusCode(200)
          .body("total", equalTo(1))
          .body("users[0].id", equalTo(TsidUtils.toString(etienne.getId())));
    }
  }
}
