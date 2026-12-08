package fr.pedalons.service.gps;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.RouteMeta;
import fr.pedalons.infrastructure.gps.TokenResponse;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.user.AccountErasureService;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Garmin's user id (stored after a connection or a refresh) and the deregistration at
 * disconnection and account erasure (docs/LEDGER_*.md API-61). Garmin is mocked.
 */
@QuarkusTest
class GarminUserIdAndDeregistrationTest extends AbstractBaseTest {

  @Inject GpsService gpsService;
  @Inject GpsConnectionTokens connectionTokens;
  @Inject AccountErasureService erasureService;
  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject TokenEncryptionService encryptionService;
  @Inject DomainGpsCredentialService credentialService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject DomainResolver domainResolver;

  @InjectMock GarminClient garminClient;

  private Domain domain;
  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createVerifiedUser("garmin-userid@example.com", "Garmin User");
    dataService.createDomainGpsCredential(
        domain, GpsServiceType.GARMIN, "garmin-client-id", encryptionService.encrypt("secret"));
  }

  private GpsServiceConnection oauth2Connection(Instant expiresAt) {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          var connection = new GpsServiceConnection(user, GpsServiceType.GARMIN);
          connection.setAccessTokenEncrypted(encryptionService.encrypt("access"));
          connection.setRefreshTokenEncrypted(encryptionService.encrypt("refresh"));
          connection.setTokenExpiresAt(expiresAt);
          connectionRepository.persist(connection);
          return connection;
        });
  }

  private GpsServiceConnection reload(GpsServiceConnection connection) {
    return QuarkusTransaction.requiringNew()
        .call(() -> connectionRepository.findById(connection.getId()));
  }

  private void callback() {
    dataService.createGpsOAuthState(
        user, "state-1", GpsServiceType.GARMIN, Instant.now().plusSeconds(600));
    when(garminClient.exchangeCode(anyString(), anyString()))
        .thenReturn(new TokenResponse("access", "refresh", 86400L, null));
    gpsService.handleCallback(
        GpsServiceType.GARMIN, "code", "state-1", TestDataService.GPS_BROWSER_BINDING);
  }

  @Test
  void callback_storesTheGarminUserId() {
    when(garminClient.fetchExternalUserId(new GpsAuth.Bearer("access"))).thenReturn("garmin-1");

    callback();

    assertEquals(
        "garmin-1",
        connectionRepository
            .findByUserAndService(user.getId(), GpsServiceType.GARMIN)
            .orElseThrow()
            .getExternalUserId());
  }

  @Test
  void callback_userIdFailureStillConnects() {
    when(garminClient.fetchExternalUserId(any())).thenThrow(new RuntimeException("boom"));

    callback();

    GpsServiceConnection connection =
        connectionRepository
            .findByUserAndService(user.getId(), GpsServiceType.GARMIN)
            .orElseThrow();
    assertNull(connection.getExternalUserId());
  }

  /** What became of the OAuth 1.0a connections (docs/LEDGER_*.md API-253, V108). */
  private GpsServiceConnection connectionToReconnect() {
    GpsServiceConnection connection = oauth2Connection(null);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          connectionRepository.findById(connection.getId()).setAutoSync(true);
          connectionRepository.markSyncReconnectRequired(connection.getId(), Instant.now());
        });
    return connection;
  }

  @Test
  void reconnection_keepsTheConnectionAndItsAutomaticSending() {
    GpsServiceConnection before = connectionToReconnect();

    callback();

    GpsServiceConnection after = reload(before);
    assertTrue(after.isAutoSync());
    assertNull(after.getSyncReconnectRequiredAt());
  }

  @Test
  void uploadGpx_onAConnectionToReconnect_sendsNothingAndKeepsIt() {
    GpsServiceConnection connection = connectionToReconnect();
    pedalonsContext.setUserForTest(user);

    assertEquals(
        ErrorCode.GPS_RECONNECT_REQUIRED,
        assertThrows(
                PedalonsException.class,
                () ->
                    gpsService.uploadGpx(
                        GpsServiceType.GARMIN, "<gpx/>".getBytes(), RouteMeta.manual("Route")))
            .getErrorCode());
    verify(garminClient, never()).createRoute(any(), any(byte[].class), any(RouteMeta.class));
    assertTrue(reload(connection).isAutoSync());
  }

  @Test
  void refresh_fillsAMissingUserId() {
    GpsServiceConnection connection = oauth2Connection(Instant.now().minusSeconds(10));
    when(garminClient.refreshToken(any(), anyString()))
        .thenReturn(new TokenResponse("access-2", "refresh-2", 86400L, null));
    when(garminClient.fetchExternalUserId(new GpsAuth.Bearer("access-2"))).thenReturn("garmin-2");

    QuarkusTransaction.requiringNew()
        .run(() ->
            connectionTokens.refresh(
                connectionRepository.findById(connection.getId()),
                credentialService
                    .getCredentials(domain.getId(), GpsServiceType.GARMIN)
                    .orElseThrow()));

    assertEquals("garmin-2", reload(connection).getExternalUserId());
  }

  @Test
  void disconnect_deregistersTheMemberAtGarmin() {
    GpsServiceConnection connection = oauth2Connection(Instant.now().plusSeconds(86400));
    pedalonsContext.setUserForTest(user);

    gpsService.disconnect(GpsServiceType.GARMIN);

    verify(garminClient).deregisterUser(new GpsAuth.Bearer("access"));
    assertTrue(
        connectionRepository.findByUserAndService(user.getId(), GpsServiceType.GARMIN).isEmpty());
  }

  @Test
  void disconnect_stillDeletesWhenDeregistrationFails() {
    oauth2Connection(Instant.now().plusSeconds(86400));
    doThrow(new RuntimeException("boom")).when(garminClient).deregisterUser(any());
    pedalonsContext.setUserForTest(user);

    gpsService.disconnect(GpsServiceType.GARMIN);

    assertTrue(
        connectionRepository.findByUserAndService(user.getId(), GpsServiceType.GARMIN).isEmpty());
  }

  @Test
  void erasure_deregistersTheMemberAtGarmin() {
    oauth2Connection(Instant.now().plusSeconds(86400));

    erasureService.removeSyncedRoutes(user.getId());

    verify(garminClient).deregisterUser(new GpsAuth.Bearer("access"));
  }

  @Test
  void erasure_failureOfDeregistrationDoesNotPropagate() {
    oauth2Connection(Instant.now().plusSeconds(86400));
    doThrow(new RuntimeException("boom")).when(garminClient).deregisterUser(any());

    assertDoesNotThrow(() -> erasureService.removeSyncedRoutes(user.getId()));
  }

  @Test
  void otherServices_areNotDeregistered() {
    dataService.createDomainGpsCredential(domain, GpsServiceType.HAMMERHEAD, "hh");
    dataService.createGpsServiceConnection(user, GpsServiceType.HAMMERHEAD);
    pedalonsContext.setUserForTest(user);

    gpsService.disconnect(GpsServiceType.HAMMERHEAD);

    verify(garminClient, never()).deregisterUser(any());
  }

  @Test
  void tokenIsExpiredWithinTenMinutes() {
    var connection = new GpsServiceConnection(user, GpsServiceType.GARMIN);
    connection.setTokenExpiresAt(Instant.now().plusSeconds(500));
    assertTrue(connection.isTokenExpired());
    connection.setTokenExpiresAt(Instant.now().plusSeconds(700));
    assertFalse(connection.isTokenExpired());
  }
}
