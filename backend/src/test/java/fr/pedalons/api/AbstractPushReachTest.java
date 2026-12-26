package fr.pedalons.api;

import static io.restassured.RestAssured.given;
import static org.mockito.Mockito.when;

import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.infrastructure.push.FcmClient;
import fr.pedalons.util.NotificationTestData;
import fr.pedalons.util.PushDeviceTestData;
import io.quarkus.test.InjectMock;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Fixtures of the two counts of people a push can reach (docs/LEDGER_*.md NOTIF-34). */
public abstract class AbstractPushReachTest extends AbstractResourceTest {

  @InjectMock protected FcmClient fcm;

  @Inject protected PushDeviceTestData devices;
  @Inject protected NotificationTestData notifications;

  @Override
  protected void setUp() {
    super.setUp();
    when(fcm.isConfigured()).thenReturn(true);
  }

  /** New members of {@code team}, none with a device. */
  protected List<User> members(Team team, String prefix, int count) {
    List<User> users = new ArrayList<>();
    for (int i = 0; i < count; i++) {
      User user = dataService.createUser(prefix + i + "@example.com", prefix + " " + i);
      dataService.addUserToTeam(user, team, TeamRole.MEMBER);
      users.add(user);
    }
    return users;
  }

  protected static String token(User user) {
    return "token-" + user.getId();
  }

  protected void withDevice(List<User> users) {
    users.forEach(user -> devices.seed(user, PushPlatform.ANDROID, token(user)));
  }

  protected void cancellationsPushOff(User user) {
    notifications.seedPreference(
        user, NotificationType.RIDE_CANCELLED, NotificationChannel.PUSH, false);
  }

  /** As the member does it, in their notification preferences. */
  protected void muteTeam(User user, Team team) {
    given()
        .auth()
        .oauth2(testTokens.site(user))
        .contentType(ContentType.JSON)
        .body(
            Map.of(
                "preferences",
                List.of(),
                "teams",
                List.of(Map.of("teamSlug", team.getSlug(), "muted", true))))
        .when()
        .put("/api/notifications/preferences")
        .then()
        .statusCode(200);
  }

  protected void register(Ride ride, RideGroup group, List<User> users) {
    users.forEach(user -> dataService.createParticipation(group, user));
  }
}
