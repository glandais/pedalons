package fr.pedalons.service.gps;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.InternalException;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.gps.response.RouteUploadResponse;
import fr.pedalons.enums.GpsOAuthVersion;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GarminOAuth1Client;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.GpsRateLimitedException;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.infrastructure.gps.RouteMeta;
import fr.pedalons.infrastructure.gps.RouteUploadResult;
import fr.pedalons.infrastructure.gps.TokenResponse;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.DomainGpsCredentialRepository;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.io.IOException;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Garmin connections converted from OAuth 1.0a to OAuth 2.0 by the token exchange, once the
 * domain's credential switched (docs/LEDGER_*.md API-61). Garmin is mocked: the exchange is {@link
 * GarminOAuth1Client}'s, the signing {@code OAuth1SignerTest}'s.
 */
@QuarkusTest
class GarminTokenMigrationTest extends AbstractBaseTest {

  private static final TokenResponse NEW_TOKENS =
      new TokenResponse("new-access", "new-refresh", 86400L, null);

  @Inject GarminTokenMigration migration;
  @Inject GpsService gpsService;
  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject DomainGpsCredentialRepository credentialRepository;
  @Inject TokenEncryptionService encryptionService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject DomainResolver domainResolver;

  @InjectMock GarminOAuth1Client garminOAuth1Client;
  @InjectMock GarminClient garminClient;

  private User user;
  private DomainGpsCredential credential;
  private GpsServiceConnection connection;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    migration.resetProvenForTests();
    Domain domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createVerifiedUser("garmin-migration@example.com", "Garmin User");
    // The domain switched to OAuth 2.0: a new client secret, the consumer secret kept aside.
    credential =
        dataService.createDomainGpsCredential(
            domain, GpsServiceType.GARMIN, "consumer-key", encryptionService.encrypt("new-secret"));
    dataService.setDomainGpsCredentialLegacySecret(
        credential, encryptionService.encrypt("legacy-secret"));
    connection =
        dataService.createOAuth1GarminConnection(
            user,
            encryptionService.encrypt("access-token"),
            encryptionService.encrypt("access-secret"),
            true);
  }

  private void convertInTransaction() {
    // The conversion owns its transaction: none is open here.
    migration.convertNow(connection.getId());
  }

  private GpsServiceConnection reload() {
    return QuarkusTransaction.requiringNew()
        .call(() -> connectionRepository.findById(connection.getId()));
  }

  @Test
  void convert_signsTheExchangeWithTheClientIdTheLegacySecretAndTheMembersToken() {
    when(garminOAuth1Client.exchangeToken(
            "consumer-key", "legacy-secret", "access-token", "access-secret"))
        .thenReturn(NEW_TOKENS);

    convertInTransaction();

    verify(garminOAuth1Client)
        .exchangeToken("consumer-key", "legacy-secret", "access-token", "access-secret");
  }

  @Test
  void convert_storesTheOAuth2TokensAndKeepsTheConnection() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenReturn(NEW_TOKENS);

    convertInTransaction();

    GpsServiceConnection converted = reload();
    assertEquals(connection.getId(), converted.getId());
    assertTrue(converted.isAutoSync());
    assertEquals(GpsOAuthVersion.OAUTH2, converted.oauthVersion());
    assertNull(converted.getAccessTokenSecretEncrypted());
    assertEquals("new-access", encryptionService.decrypt(converted.getAccessTokenEncrypted()));
    assertEquals("new-refresh", encryptionService.decrypt(converted.getRefreshTokenEncrypted()));
    assertNotNull(converted.getTokenExpiresAt());
    assertTrue(converted.getTokenExpiresAt().isAfter(Instant.now().plusSeconds(86000)));
  }

  @Test
  void convert_isANoOpOnAnAlreadyConvertedConnection() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenReturn(NEW_TOKENS);
    convertInTransaction();

    convertInTransaction();

    verify(garminOAuth1Client, org.mockito.Mockito.times(1))
        .exchangeToken(anyString(), anyString(), anyString(), anyString());
  }

  @Test
  void convert_refusedByGarmin_changesNothing() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsTokenRefusedException("Garmin", 401));

    assertThrows(RuntimeException.class, this::convertInTransaction);

    GpsServiceConnection unchanged = reload();
    assertEquals(GpsOAuthVersion.OAUTH1, unchanged.oauthVersion());
    assertEquals("access-token", encryptionService.decrypt(unchanged.getAccessTokenEncrypted()));
  }

  @Test
  void isConvertible_needsTheLegacySecretAndAnOAuth2Credential() {
    DomainGpsCredential withLegacy = credentialRepository.findById(credential.getId());
    assertTrue(GarminTokenMigration.isConvertible(connection, withLegacy));

    DomainGpsCredential withoutLegacy = new DomainGpsCredential();
    withoutLegacy.setServiceType(GpsServiceType.GARMIN);
    assertFalse(GarminTokenMigration.isConvertible(connection, withoutLegacy));

    withLegacy.setOauthVersion(GpsOAuthVersion.OAUTH1);
    assertFalse(GarminTokenMigration.isConvertible(connection, withLegacy));
  }

  @Test
  void upload_convertsTheConnectionInsteadOfDroppingIt() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenReturn(NEW_TOKENS);
    byte[] gpx = "<gpx/>".getBytes();
    when(garminClient.uploadRoute("new-access", gpx, RouteMeta.manual("Route")))
        .thenReturn(RouteUploadResult.success("42"));
    pedalonsContext.setUserForTest(user);

    RouteUploadResponse response = gpsService.uploadGpx(GpsServiceType.GARMIN, gpx, "Route");

    assertTrue(response.success());
    GpsServiceConnection converted = reload();
    assertEquals(GpsOAuthVersion.OAUTH2, converted.oauthVersion());
    assertTrue(converted.isAutoSync());
  }

  @Test
  void upload_refusedExchange_afterASuccessInTheDomain_dropsTheConnection() {
    migration.markExchangeProven(connection.getUser().getDomain().getId());
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsTokenRefusedException("Garmin", 401));
    pedalonsContext.setUserForTest(user);

    RouteUploadResponse response =
        gpsService.uploadGpx(GpsServiceType.GARMIN, "<gpx/>".getBytes(), "Route");

    assertFalse(response.success());
    assertTrue(
        connectionRepository.findByUserAndService(user.getId(), GpsServiceType.GARMIN).isEmpty());
  }

  @Test
  void upload_refusedExchange_beforeAnyExchangeSucceeded_keepsTheConnection() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsTokenRefusedException("Garmin", 401));
    pedalonsContext.setUserForTest(user);

    assertThrows(
        RuntimeException.class,
        () -> gpsService.uploadGpx(GpsServiceType.GARMIN, "<gpx/>".getBytes(), "Route"));

    // A credential Garmin does not accept looks like a revoked token: nothing is destroyed.
    assertEquals(GpsOAuthVersion.OAUTH1, reload().oauthVersion());
  }

  @Test
  void upload_transientFailure_keepsTheConnectionAndFailsTheUpload() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new InternalException(ErrorCode.GPS_TOKEN_EXCHANGE_FAILED, new IOException()));
    pedalonsContext.setUserForTest(user);

    assertThrows(
        InternalException.class,
        () -> gpsService.uploadGpx(GpsServiceType.GARMIN, "<gpx/>".getBytes(), "Route"));

    assertEquals(GpsOAuthVersion.OAUTH1, reload().oauthVersion());
    verify(garminClient, never()).uploadRoute(anyString(), any(byte[].class), any(RouteMeta.class));
  }

  @Test
  void upload_rateLimitedExchange_keepsTheConnection() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsRateLimitedException("Garmin"));
    pedalonsContext.setUserForTest(user);

    assertThrows(
        InternalException.class,
        () -> gpsService.uploadGpx(GpsServiceType.GARMIN, "<gpx/>".getBytes(), "Route"));

    assertEquals(GpsOAuthVersion.OAUTH1, reload().oauthVersion());
  }

  @Test
  void upload_withoutLegacySecret_dropsTheConnectionAsBefore() {
    dataService.setDomainGpsCredentialLegacySecret(credential, null);
    pedalonsContext.setUserForTest(user);

    RouteUploadResponse response =
        gpsService.uploadGpx(GpsServiceType.GARMIN, "<gpx/>".getBytes(), "Route");

    assertFalse(response.success());
    verify(garminOAuth1Client, never())
        .exchangeToken(anyString(), anyString(), anyString(), anyString());
    assertTrue(
        connectionRepository.findByUserAndService(user.getId(), GpsServiceType.GARMIN).isEmpty());
  }

  @Test
  void initiateOAuth_aConvertibleConnectionCountsAsConnected() {
    pedalonsContext.setUserForTest(user);

    assertThrows(
        fr.pedalons.common.exception.BusinessException.class,
        () -> gpsService.initiateOAuth(GpsServiceType.GARMIN));
  }

  @Test
  void convert_storesTheGarminUserIdFetchedWithTheNewBearerToken() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenReturn(NEW_TOKENS);
    when(garminClient.fetchExternalUserId(new GpsAuth.Bearer("new-access")))
        .thenReturn("garmin-user-1");

    convertInTransaction();

    assertEquals("garmin-user-1", reload().getExternalUserId());
  }

  @Test
  void convert_keepsTheTokensWhenTheCallerLaterFails() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenReturn(NEW_TOKENS);

    // The conversion commits on its own: a caller's rollback after it loses nothing.
    assertThrows(
        IllegalStateException.class,
        () ->
            QuarkusTransaction.requiringNew()
                .run(() -> {
                  migration.convertNow(connection.getId());
                  throw new IllegalStateException("unrelated work failed");
                }));

    assertEquals(GpsOAuthVersion.OAUTH2, reload().oauthVersion());
  }

  @Test
  void convert_aSuccessProvesTheDomain_aRefusalDoesNot() {
    Long domainId = connection.getUser().getDomain().getId();
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsTokenRefusedException("Garmin", 401));
    assertThrows(RuntimeException.class, this::convertInTransaction);
    assertFalse(migration.isExchangeProven(domainId));

    // doReturn: a when(...) here would call the mock, which still throws the refusal.
    doReturn(NEW_TOKENS)
        .when(garminOAuth1Client)
        .exchangeToken(anyString(), anyString(), anyString(), anyString());
    convertInTransaction();
    assertTrue(migration.isExchangeProven(domainId));
  }

  @Test
  void convert_userIdFailureLeavesItNullWithoutFailingTheConversion() {
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenReturn(NEW_TOKENS);
    when(garminClient.fetchExternalUserId(any())).thenThrow(new RuntimeException("boom"));

    convertInTransaction();

    GpsServiceConnection converted = reload();
    assertEquals(GpsOAuthVersion.OAUTH2, converted.oauthVersion());
    assertNull(converted.getExternalUserId());
  }
}
