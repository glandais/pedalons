package fr.pedalons.api.teams;

import fr.pedalons.api.AbstractQueryCountTest;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The pending requests to join cost a fixed number of queries (docs/LEDGER_*.md API-341). */
@QuarkusTest
class TeamJoinRequestQueryCountTest extends AbstractQueryCountTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @Test
  void listJoinRequests_costDoesNotScaleWithRowCount() {
    for (int i = 0; i < LARGE_PAGE; i++) {
      var user = dataService.createUser("budget" + i + "@example.com", "Budget " + i);
      dataService.createJoinRequest(team1, user, "message " + i);
    }
    assertFlatQueryCount(
        "GET /api/teams/{teamSlug}/join-requests",
        asUser1(),
        "/api/teams/" + team1Slug + "/join-requests");
  }
}
