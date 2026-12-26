package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Reading a roll call costs the same statements for 2 people as for 20 (docs/LEDGER_*.md API-348).
 * The list is not paginated, so its rows are all loaded: statements alone are compared.
 */
@QuarkusTest
class RollCallQueryCountTest extends AbstractResourceTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private String rollCall(String slug, int people) {
    Ride ride =
        dataService.createRide(
            team1,
            user1,
            slug,
            slug,
            Instant.now().plus(1, ChronoUnit.HOURS),
            Visibility.PUBLIC,
            Status.PUBLISHED);
    RideGroup group = dataService.createRideGroup(user1, ride, "G", 0);
    for (int i = 0; i < people; i++) {
      User user = dataService.createUser(slug + i + "@example.com", slug + " " + i);
      dataService.addUserToTeam(user, team1, TeamRole.MEMBER);
      dataService.setPresentAt(dataService.createParticipation(group, user), Instant.now());
    }
    return "/api/teams/"
        + team1Slug
        + "/rides/"
        + slug
        + "/groups/"
        + TsidUtils.toString(group.getId())
        + "/roll-call";
  }

  private long statements(String path) {
    String token = getAccessToken(USER1);
    return queryStats
        .measureAll(
            path, () -> given().auth().oauth2(token).when().get(path).then().statusCode(200))
        .statements();
  }

  @Test
  void rollCall_costDoesNotScaleWithPeople() {
    dataService.setTeamRollCall(team1, true);
    String two = rollCall("two", 2);
    String twenty = rollCall("twenty", 20);
    assertEquals(statements(two), statements(twenty));
  }
}
