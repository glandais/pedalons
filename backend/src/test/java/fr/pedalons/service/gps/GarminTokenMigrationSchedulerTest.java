package fr.pedalons.service.gps;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.InternalException;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.GpsOAuthVersion;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GarminOAuth1Client;
import fr.pedalons.infrastructure.gps.GpsRateLimitedException;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.infrastructure.gps.TokenResponse;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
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

/** The background conversion of the Garmin connections left on OAuth 1.0a (API-61). */
@QuarkusTest
class GarminTokenMigrationSchedulerTest extends AbstractBaseTest {

  private static final TokenResponse NEW_TOKENS =
      new TokenResponse("new-access", "new-refresh", 86400L, null);

  @Inject GarminTokenMigrationScheduler scheduler;
  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject TokenEncryptionService encryptionService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;

  @Inject GarminTokenMigration migration;

  @InjectMock GarminOAuth1Client garminOAuth1Client;
  // Every conversion fetches the member's user id: no real call to Garmin.
  @InjectMock GarminClient garminClient;

  private Domain domain;
  private int users;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    // The scheduler is an application-scoped bean: a pause or a held-back connection of an earlier
    // test must not leak into this one.
    scheduler.resetForTests();
    migration.resetProvenForTests();
    domain = dataService.getOrCreateDefaultDomain();
    users = 0;
  }

  private DomainGpsCredential garminCredential(
      Domain d, String key, GpsOAuthVersion version, boolean legacy) {
    DomainGpsCredential credential =
        dataService.createDomainGpsCredential(
            d, GpsServiceType.GARMIN, key, encryptionService.encrypt("secret-" + key));
    dataService.setDomainGpsCredentialOAuthVersion(credential, version);
    if (legacy) {
      dataService.setDomainGpsCredentialLegacySecret(
          credential, encryptionService.encrypt("legacy-" + key));
    }
    return credential;
  }

  private GpsServiceConnection oauth1Connection(Domain d) {
    User user = dataService.createVerifiedUser(d, "member" + (users++) + "@example.com", "Member");
    return dataService.createOAuth1GarminConnection(
        user, encryptionService.encrypt("token"), encryptionService.encrypt("secret"), false);
  }

  private GpsOAuthVersion versionOf(GpsServiceConnection connection) {
    return QuarkusTransaction.requiringNew()
        .call(() -> connectionRepository.findById(connection.getId()).oauthVersion());
  }

  @Test
  void pass_convertsOnlyTheDomainsSwitchedToOAuth2WithALegacySecret() {
    garminCredential(domain, "key-a", GpsOAuthVersion.OAUTH2, true);
    Domain still1 =
        dataService.createDomain("still1.example.com", "Still OAuth1", "https://still1");
    garminCredential(still1, "key-b", GpsOAuthVersion.OAUTH1, false);
    Domain noLegacy =
        dataService.createDomain("nolegacy.example.com", "No legacy", "https://nolegacy");
    garminCredential(noLegacy, "key-c", GpsOAuthVersion.OAUTH2, false);
    GpsServiceConnection a = oauth1Connection(domain);
    GpsServiceConnection b = oauth1Connection(still1);
    GpsServiceConnection c = oauth1Connection(noLegacy);
    when(garminOAuth1Client.exchangeToken("key-a", "legacy-key-a", "token", "secret"))
        .thenReturn(NEW_TOKENS);

    GarminTokenMigrationScheduler.Report report = scheduler.pass(50, Instant.now());

    assertEquals(1, report.converted());
    assertEquals(GpsOAuthVersion.OAUTH2, versionOf(a));
    assertEquals(GpsOAuthVersion.OAUTH1, versionOf(b));
    assertEquals(GpsOAuthVersion.OAUTH1, versionOf(c));
    verify(garminOAuth1Client, times(1))
        .exchangeToken(anyString(), anyString(), anyString(), anyString());
  }

  @Test
  void pass_respectsThePerRunBound() {
    garminCredential(domain, "key-a", GpsOAuthVersion.OAUTH2, true);
    GpsServiceConnection first = oauth1Connection(domain);
    GpsServiceConnection second = oauth1Connection(domain);
    GpsServiceConnection third = oauth1Connection(domain);
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenReturn(NEW_TOKENS);

    assertEquals(2, scheduler.pass(2, Instant.now()).converted());
    long left =
        java.util.stream.Stream.of(first, second, third)
            .filter(c -> versionOf(c) == GpsOAuthVersion.OAUTH1)
            .count();
    assertEquals(1, left);

    assertEquals(1, scheduler.pass(2, Instant.now()).converted());
    assertEquals(0, scheduler.pass(2, Instant.now()).converted());
  }

  @Test
  void pass_aRefusedTokenIsMarkedToReconnectNotDropped_andNotRetried() {
    garminCredential(domain, "key-a", GpsOAuthVersion.OAUTH2, true);
    GpsServiceConnection refused = oauth1Connection(domain);
    // An exchange already succeeded in the domain: the refusal is this token's.
    migration.markExchangeProven(domain.getId());
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsTokenRefusedException("Garmin", 401));

    assertEquals(1, scheduler.pass(50, Instant.now()).refused());

    GpsServiceConnection kept =
        QuarkusTransaction.requiringNew()
            .call(() -> connectionRepository.findById(refused.getId()));
    assertNotNull(kept);
    assertEquals(GpsOAuthVersion.OAUTH1, kept.oauthVersion());
    assertNotNull(kept.getSyncReconnectRequiredAt());
    assertEquals(0, scheduler.pass(50, Instant.now()).refused());
  }

  @Test
  void pass_aTransientFailureKeepsTheConnectionAndIsNotRetriedAtOnce() {
    garminCredential(domain, "key-a", GpsOAuthVersion.OAUTH2, true);
    GpsServiceConnection failing = oauth1Connection(domain);
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new InternalException(ErrorCode.GPS_TOKEN_EXCHANGE_FAILED, new IOException()));

    assertEquals(1, scheduler.pass(50, Instant.now()).failed());
    assertEquals(0, scheduler.pass(50, Instant.now()).failed());

    assertEquals(GpsOAuthVersion.OAUTH1, versionOf(failing));
  }

  @Test
  void pass_aRateLimitEndsTheRunAndPausesTheJob() {
    garminCredential(domain, "key-a", GpsOAuthVersion.OAUTH2, true);
    oauth1Connection(domain);
    oauth1Connection(domain);
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsRateLimitedException("Garmin"));
    Instant now = Instant.now();

    assertTrue(scheduler.pass(50, now).rateLimited());
    assertTrue(scheduler.pass(50, now.plusSeconds(10)).rateLimited());

    verify(garminOAuth1Client, times(1))
        .exchangeToken(anyString(), anyString(), anyString(), anyString());
  }

  @Test
  void pass_refusalsBeforeAnySuccess_markNothingAndTripTheBreaker() {
    garminCredential(domain, "key-a", GpsOAuthVersion.OAUTH2, true);
    java.util.List<GpsServiceConnection> all = new java.util.ArrayList<>();
    for (int i = 0; i < GarminTokenMigrationScheduler.BREAKER_THRESHOLD + 2; i++) {
      all.add(oauth1Connection(domain));
    }
    when(garminOAuth1Client.exchangeToken(anyString(), anyString(), anyString(), anyString()))
        .thenThrow(new GpsTokenRefusedException("Garmin", 401));
    Instant now = Instant.now();

    GarminTokenMigrationScheduler.Report report = scheduler.pass(50, now);

    assertTrue(report.breakerTripped());
    assertEquals(0, report.refused());
    verify(garminOAuth1Client, times(GarminTokenMigrationScheduler.BREAKER_THRESHOLD))
        .exchangeToken(anyString(), anyString(), anyString(), anyString());
    for (GpsServiceConnection c : all) {
      GpsServiceConnection kept =
          QuarkusTransaction.requiringNew().call(() -> connectionRepository.findById(c.getId()));
      assertNull(kept.getSyncReconnectRequiredAt());
      assertEquals(GpsOAuthVersion.OAUTH1, kept.oauthVersion());
    }
    // Paused: nothing is tried for a while.
    assertTrue(scheduler.pass(50, now.plusSeconds(60)).rateLimited());
  }

  @Test
  void pass_withNothingToConvert_doesNothing() {
    garminCredential(domain, "key-a", GpsOAuthVersion.OAUTH2, true);

    GarminTokenMigrationScheduler.Report report = scheduler.pass(50, Instant.now());

    assertEquals(0, report.converted() + report.refused() + report.failed());
  }
}
