package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractQueryCountTest;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.util.QueryStats;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The list of authorized applications costs a fixed number of queries whatever the number of lines
 * (docs/LEDGER_*.md API-270, the rule of the lookups per page): the consents with their
 * application, the live accesses, and the names of the applications that have no consent.
 */
@QuarkusTest
class AuthorizedApplicationsQueryCountTest extends AbstractQueryCountTest {

  @Inject TestOAuthClients clients;
  @Inject OAuthConsentRepository consentRepository;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  /** {@code count} applications, each with a consent and a live access of user1. */
  private void authorize(int count, int firstIndex) {
    for (int i = firstIndex; i < firstIndex + count; i++) {
      OAuthClient client =
          clients.declare(user2, "Appli " + i, "https://app" + i + ".example.org/cb");
      QuarkusTransaction.requiringNew()
          .run(() ->
              consentRepository.recordUnion(
                  user1.getId(), client.getId(), Set.of(OAuthScope.READ), true));
      testTokens.forApplication(user1, client.getClientId(), Set.of(OAuthScope.READ));
    }
  }

  private QueryStats.Counters measure(String label) {
    String token = getAccessToken(USER1);
    return queryStats.measureAll(
        label,
        () ->
            given()
                .auth()
                .oauth2(token)
                .when()
                .get("/api/users/me/authorized-applications")
                .then()
                .statusCode(200));
  }

  @Test
  void theListCostsTheSameForOneApplicationAndForEight() {
    authorize(1, 0);
    // Warm: the first call of a token also resolves its session.
    measure("authorized applications [warm]");
    QueryStats.Counters one = measure("authorized applications [1]");

    authorize(7, 1);
    QueryStats.Counters eight = measure("authorized applications [8]");

    long growth = eight.statements() - one.statements();
    assertTrue(
        growth <= 1,
        () ->
            "One application cost "
                + one.statements()
                + " statements, eight cost "
                + eight.statements()
                + ": the list must not read per line");
  }
}
