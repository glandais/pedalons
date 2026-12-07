package fr.pedalons.service.gps;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GarminPermissions;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.GpsCallResult;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.infrastructure.gps.TokenResponse;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.service.gps.sync.GpsRouteSyncService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.GpsSyncTestData;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Garmin's notices, and the deletion of a connection whose authorization is withdrawn
 * (docs/LEDGER_*.md API-252). Garmin is mocked.
 */
@QuarkusTest
class GarminWebhookServiceTest extends AbstractResourceTest {

  private static final String GARMIN_USER = "d3315b1072421d0dd7c8f6b8e1de4df8";
  private static final String DEREGISTRATION =
      "{\"deregistrations\":[{\"userId\":\"" + GARMIN_USER + "\"}]}";
  private static final String PERMISSION_CHANGE =
      "{\"userPermissionsChange\":[{\"userId\":\""
          + GARMIN_USER
          + "\",\"permissions\":[\"ACTIVITY_EXPORT\"]}]}";
  private static final GarminPermissions GRANTED =
      new GarminPermissions.Granted(Set.of(GarminPermissions.COURSE_IMPORT));

  @Inject GarminWebhookService webhookService;
  @Inject GpsRouteSyncService syncService;
  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject TokenEncryptionService encryptionService;
  @Inject DomainResolver domainResolver;
  @Inject GpsSyncTestData sync;

  @InjectMock GarminClient garmin;
  @InjectMock GpsRouteGpx routeGpx;

  private GpsServiceConnection connection;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    domainResolver.setDomainForTest(domain);
    dataService.createDomainGpsCredential(
        domain, GpsServiceType.GARMIN, "garmin-client", encryptionService.encrypt("secret"));
    connection = sync.connect(user1, GpsServiceType.GARMIN, true);
    QuarkusTransaction.requiringNew()
        .run(
            () -> connectionRepository.findById(connection.getId()).setExternalUserId(GARMIN_USER));
  }

  private void notice(String body) {
    webhookService.checks(domain.getId(), body).forEach(webhookService::run);
  }

  private GpsServiceConnection reload() {
    return sync.connection(connection.getId());
  }

  private void refuseRefresh() {
    when(garmin.refreshToken(any(DomainGpsCredential.class), anyString()))
        .thenThrow(new GpsTokenRefusedException("Garmin", 400));
  }

  private void acceptRefresh() {
    when(garmin.refreshToken(any(DomainGpsCredential.class), anyString()))
        .thenReturn(new TokenResponse("fresh", "fresh-refresh", 3600L, null));
  }

  @Test
  void deregistration_confirmedByGarmin_deletesTheConnection() {
    when(garmin.fetchPermissions(any())).thenReturn(new GarminPermissions.Unauthorized());
    refuseRefresh();

    notice(DEREGISTRATION);

    assertNull(reload());
  }

  @Test
  void deregistration_ofAnExpiredToken_deletesTheConnection() {
    sync.expireToken(connection.getId());
    refuseRefresh();

    notice(DEREGISTRATION);

    assertNull(reload());
  }

  /** A forged notice, or one that comes after the member connected again. */
  @Test
  void deregistration_deniedByGarmin_changesNothing() {
    when(garmin.fetchPermissions(any())).thenReturn(GRANTED);

    notice(DEREGISTRATION);

    assertTrue(reload().isAutoSync());
    assertNull(reload().getSyncReconnectRequiredAt());
  }

  @Test
  void deregistration_withoutAnAnswerFromGarmin_changesNothing() {
    when(garmin.fetchPermissions(any())).thenReturn(new GarminPermissions.Unknown());

    notice(DEREGISTRATION);

    assertNull(reload().getSyncReconnectRequiredAt());
  }

  @Test
  void permissionWithdrawn_requiresAReconnection_andItsReturnLiftsIt() {
    when(garmin.fetchPermissions(any()))
        .thenReturn(new GarminPermissions.Granted(Set.of("ACTIVITY_EXPORT")))
        .thenReturn(GRANTED);

    notice(PERMISSION_CHANGE);
    assertNotNull(reload().getSyncReconnectRequiredAt());

    notice(PERMISSION_CHANGE);
    assertNull(reload().getSyncReconnectRequiredAt());
    assertTrue(reload().isAutoSync());
  }

  /** A wrong client secret refuses every refresh: alone, it must not delete connections. */
  @Test
  void permissionChange_whoseRefreshIsRefused_onlyMarksTheConnection() {
    sync.expireToken(connection.getId());
    refuseRefresh();

    notice(PERMISSION_CHANGE);

    assertNotNull(reload().getSyncReconnectRequiredAt());
  }

  @Test
  void unknownUsersAndOtherDomains_giveNoCheck() {
    assertEquals(List.of(), webhookService.checks(domain.getId() + 1, DEREGISTRATION));
    assertEquals(
        List.of(),
        webhookService.checks(domain.getId(), "{\"deregistrations\":[{\"userId\":\"x\"}]}"));
    assertEquals(
        List.of(), webhookService.checks(domain.getId(), "{\"activities\":[{\"userId\":\"x\"}]}"));
  }

  @Test
  void endpoint_takesTheNoticeAnonymously_andAsksGarmin() {
    when(garmin.fetchPermissions(any())).thenReturn(GRANTED);

    given()
        .contentType(ContentType.JSON)
        .body(DEREGISTRATION)
        .when()
        .post("/api/gps/webhooks/garmin")
        .then()
        .statusCode(200);

    verify(garmin, timeout(5_000))
        .fetchPermissions(new GpsAuth.Bearer(GpsSyncTestData.ACCESS_TOKEN));
  }

  @Test
  void endpoint_refusesWhatIsNotJson() {
    given()
        .contentType(ContentType.JSON)
        .body("{nope")
        .when()
        .post("/api/gps/webhooks/garmin")
        .then()
        .statusCode(400);
    verify(garmin, never()).fetchPermissions(any());
  }

  // ------------------------------------------------------------------ the 401 of a send

  private ErrorCode uploadError() {
    Route route = sync.routeWithGpx(team1, user1, "Boucle");
    when(routeGpx.read(any())).thenReturn("<gpx/>".getBytes());
    when(garmin.createRoute(any(), any(), any())).thenReturn(new GpsCallResult.Unauthorized());
    return assertThrows(
            PedalonsException.class,
            () ->
                syncService.uploadManually(
                    domain.getId(), user1.getId(), connection.getId(), route.getId()))
        .getErrorCode();
  }

  @Test
  void send_tokenAndRefreshRefused_deletesTheConnection() {
    refuseRefresh();

    assertEquals(ErrorCode.GPS_RECONNECT_REQUIRED, uploadError());

    assertNull(reload());
  }

  /** The refresh works: Garmin still knows the member, the 401 is something else. */
  @Test
  void send_refusedWithAFreshToken_onlyMarksTheConnection() {
    acceptRefresh();

    assertEquals(ErrorCode.GPS_RECONNECT_REQUIRED, uploadError());

    assertNotNull(reload().getSyncReconnectRequiredAt());
  }
}
