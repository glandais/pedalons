package fr.pedalons.api.notifications;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.notification.PushDevice;
import fr.pedalons.dto.notifications.request.PushDeviceRegistration;
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.util.PushDeviceTestData;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Registering and dropping push devices — the address book of the PUSH channel. */
@QuarkusTest
class PushDeviceResourceTest extends AbstractResourceTest {

  private static final String TOKEN = "fcm-token-abcdef";

  @Inject PushDeviceTestData devices;

  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private void register(String user, PushDeviceRegistration registration, int status) {
    given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType("application/json")
        .body(registration)
        .when()
        .post("/api/push-devices")
        .then()
        .statusCode(status);
  }

  private static PushDeviceRegistration registration(String token, String deviceName) {
    return new PushDeviceRegistration(token, PushPlatform.ANDROID, deviceName, "2.1.0");
  }

  @Test
  void register_thenUnregister() {
    register(USER1, registration(TOKEN, "Pixel 8a"), 204);

    List<PushDevice> registered = devices.of(user1);
    assertEquals(1, registered.size());
    assertEquals(TOKEN, registered.getFirst().getToken());
    assertEquals("Pixel 8a", registered.getFirst().getDeviceName());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body(Map.of("token", TOKEN))
        .when()
        .post("/api/push-devices/unregister")
        .then()
        .statusCode(204);

    assertTrue(devices.of(user1).isEmpty());
  }

  /** The app registers at every launch: the second call must refresh, not accumulate. */
  @Test
  void registeringTwice_keepsOneDevice() {
    register(USER1, registration(TOKEN, "Pixel 8a"), 204);
    register(USER1, registration(TOKEN, "Le Pixel de Gaby"), 204);

    List<PushDevice> registered = devices.of(user1);
    assertEquals(1, registered.size());
    assertEquals("Le Pixel de Gaby", registered.getFirst().getDeviceName());
  }

  /**
   * A phone lent to someone else: the token addresses the install, so it follows whoever is signed
   * in. Its previous owner must stop being notified on a device they no longer hold.
   */
  @Test
  void registeringSomeoneElsesToken_movesIt() {
    register(USER1, registration(TOKEN, "Pixel 8a"), 204);
    register(USER2, registration(TOKEN, "Pixel 8a"), 204);

    assertTrue(devices.of(user1).isEmpty());
    assertEquals(1, devices.of(user2).size());
  }

  /**
   * The app updated to installation IDs: its former token must go, or every push would arrive
   * twice. Another install's token stays, even one the ID's underscore would match as a wildcard
   * (docs/LEDGER_*.md NOTIF-12).
   */
  @Test
  void registeringAnInstallationId_dropsTheTokensOfTheSameInstall() {
    String fid = "dQw4w9WgXcQ_aBcD-12345";
    String otherInstall = "dQw4w9WgXcQxaBcD-12345:APA91bOther";
    register(USER1, registration(fid + ":APA91bFormer", "Pixel 8a"), 204);
    register(USER1, registration(otherInstall, "iPad"), 204);

    register(USER1, registration(fid, "Pixel 8a"), 204);
    register(USER1, registration(fid, "Pixel 8a"), 204);

    assertEquals(
        List.of(otherInstall, fid), devices.of(user1).stream().map(PushDevice::getToken).toList());
  }

  /** Unregistering is scoped to the caller, and says nothing about tokens that are not theirs. */
  @Test
  void unregisteringSomeoneElsesToken_changesNothing() {
    register(USER1, registration(TOKEN, "Pixel 8a"), 204);

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType(ContentType.JSON)
        .body(Map.of("token", TOKEN))
        .when()
        .post("/api/push-devices/unregister")
        .then()
        .statusCode(204);

    assertEquals(1, devices.of(user1).size());
  }

  /**
   * The former form put the token in the path, hence in the access log; it is gone, and must not
   * come back (docs/LEDGER_*.md API-45, API-56).
   */
  @Test
  void unregisteringThroughTheFormerPath_isNotServed() {
    register(USER1, registration(TOKEN, "Pixel 8a"), 204);

    int status =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .when()
            .delete("/api/push-devices/" + TOKEN)
            .then()
            .extract()
            .statusCode();

    assertTrue(status == 404 || status == 405, "status " + status);
    assertEquals(1, devices.of(user1).size());
  }

  @Test
  void unregisteringABlankToken_isRejected() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body(Map.of("token", " "))
        .when()
        .post("/api/push-devices/unregister")
        .then()
        .statusCode(400);
  }

  @Test
  void blankToken_isRejected() {
    register(USER1, registration("  ", "Pixel 8a"), 400);
  }

  @Test
  void anonymous_isUnauthorized() {
    given()
        .contentType("application/json")
        .body(registration(TOKEN, "Pixel 8a"))
        .when()
        .post("/api/push-devices")
        .then()
        .statusCode(401);
  }
}
