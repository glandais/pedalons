package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;

import fr.pedalons.api.AbstractQueryCountTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Reading the after-ride texts costs a fixed number of queries (docs/LEDGER_*.md API-347). */
@QuarkusTest
class RideStoryQueryCountTest extends AbstractQueryCountTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private String ride(String slug, int groups) {
    Ride ride =
        dataService.createRide(
            team1,
            user1,
            slug,
            slug,
            Instant.now().minus(1, ChronoUnit.DAYS),
            Visibility.PUBLIC,
            Status.PUBLISHED);
    String base = "/api/teams/" + team1Slug + "/rides/" + slug;
    for (int i = 0; i < groups; i++) {
      // A writer and a capitaine of its own per group: what a per-row query would show.
      User writer = dataService.createUser(slug + i + "@example.com", slug + " " + i);
      dataService.addUserToTeam(writer, team1, TeamRole.MEMBER);
      RideGroup group = dataService.createRideGroup(user1, ride, "G" + i, i);
      dataService.setRideGroupLeader(group, writer);
      given()
          .auth()
          .oauth2(testTokens.site(writer))
          .contentType("application/json")
          .body(Map.of("turnout", "12"))
          .when()
          .put(base + "/groups/" + TsidUtils.toString(group.getId()) + "/story")
          .then()
          .statusCode(200);
    }
    return base + "/stories";
  }

  @Test
  void stories_costDoesNotScaleWithGroupCount() {
    String one = ride("one", 1);
    String six = ride("six", 6);
    assertFlatAcrossResources(
        "GET /api/teams/{teamSlug}/rides/{rideSlug}/stories", asUser1(), one, six);
  }
}
