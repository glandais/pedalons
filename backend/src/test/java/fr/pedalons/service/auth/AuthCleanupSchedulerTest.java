package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.AuthToken;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.AuthTokenType;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.enums.WebAuthnChallengeType;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.AuthTokenRepository;
import fr.pedalons.repository.auth.DeviceCodeRepository;
import fr.pedalons.repository.auth.WebAuthnChallengeRepository;
import fr.pedalons.repository.gps.GpsOAuthStateRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

@QuarkusTest
class AuthCleanupSchedulerTest extends AbstractBaseTest {

  @Inject AuthCleanupScheduler authCleanupScheduler;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject AuthTokenRepository authTokenRepository;
  @Inject GpsOAuthStateRepository gpsOAuthStateRepository;
  @Inject DeviceCodeRepository deviceCodeRepository;
  @Inject WebAuthnChallengeRepository webAuthnChallengeRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject fr.pedalons.util.TestOAuthClients oauthClients;
  @Inject fr.pedalons.util.TestTokens testTokens;

  @Inject
  fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository oauthAuthorizationCodeRepository;

  private Domain domain;
  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createVerifiedUser("cleanup@example.com", "Cleanup User");
  }

  @Nested
  class CleanupExpiredAuthData {

    @Test
    void shouldDeleteExpiredSessions() {
      // Create expired session
      dataService.createExpiredAuthSession(user, "expired-hash");
      // Create valid session
      Instant futureExpiry = Instant.now().plus(7, ChronoUnit.DAYS);
      dataService.createAuthSession(user, "valid-hash", futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(1, authSessionRepository.count());
    }

    @Test
    void shouldDeleteRevokedSessions() {
      // Create and revoke a session
      Instant futureExpiry = Instant.now().plus(7, ChronoUnit.DAYS);
      AuthSession session = dataService.createAuthSession(user, "revoked-hash", futureExpiry);
      dataService.revokeAuthSession(session);
      // Create valid session
      dataService.createAuthSession(user, "valid-hash", futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(1, authSessionRepository.count());
    }

    @Test
    void shouldDeleteExpiredTokens() {
      // Create expired token
      dataService.createExpiredAuthToken("expired@example.com", "expired-hash", AuthTokenType.OTP);
      // Create valid token
      Instant futureExpiry = Instant.now().plus(24, ChronoUnit.HOURS);
      dataService.createAuthToken(
          "valid@example.com", "valid-hash", AuthTokenType.OTP, futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(1, authTokenRepository.count());
    }

    @Test
    void shouldDeleteUsedTokens() {
      // Create and use a token
      Instant futureExpiry = Instant.now().plus(24, ChronoUnit.HOURS);
      AuthToken usedToken =
          dataService.createAuthToken(
              "used@example.com", "used-hash", AuthTokenType.OTP, futureExpiry);
      dataService.markAuthTokenUsed(usedToken);
      // Create valid token
      dataService.createAuthToken(
          "valid@example.com", "valid-hash", AuthTokenType.OTP, futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(1, authTokenRepository.count());
    }

    @Test
    void shouldHandleNoDataToClean() {
      // No sessions or tokens
      assertDoesNotThrow(() -> authCleanupScheduler.cleanupExpiredAuthData());
    }

    @Test
    void shouldCleanBothSessionsAndTokens() {
      // Create expired session
      dataService.createExpiredAuthSession(user, "expired-session");
      // Create expired token
      dataService.createExpiredAuthToken(
          "expired@example.com", "expired-token", AuthTokenType.EMAIL_VERIFICATION);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(0, authSessionRepository.count());
      assertEquals(0, authTokenRepository.count());
    }

    @Test
    void shouldNotDeleteValidSessions() {
      Instant futureExpiry = Instant.now().plus(7, ChronoUnit.DAYS);
      dataService.createAuthSession(user, "valid-1", futureExpiry);
      dataService.createAuthSession(user, "valid-2", futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(2, authSessionRepository.count());
    }

    @Test
    void shouldNotDeleteValidTokens() {
      Instant futureExpiry = Instant.now().plus(24, ChronoUnit.HOURS);
      dataService.createAuthToken("user1@example.com", "hash-1", AuthTokenType.OTP, futureExpiry);
      dataService.createAuthToken(
          "user2@example.com", "hash-2", AuthTokenType.EMAIL_VERIFICATION, futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(2, authTokenRepository.count());
    }
  }

  @Nested
  class CleanupExpiredGpsOAuthStates {

    @Test
    void shouldDeleteExpiredGpsOAuthStates() {
      Instant futureExpiry = Instant.now().plus(10, ChronoUnit.MINUTES);
      dataService.createExpiredGpsOAuthState(user, "expired-state", GpsServiceType.HAMMERHEAD);
      dataService.createGpsOAuthState(user, "valid-state", GpsServiceType.HAMMERHEAD, futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(1, gpsOAuthStateRepository.count());
    }

    @Test
    void shouldNotDeleteValidGpsOAuthStates() {
      Instant futureExpiry = Instant.now().plus(10, ChronoUnit.MINUTES);
      dataService.createGpsOAuthState(user, "state-1", GpsServiceType.HAMMERHEAD, futureExpiry);
      dataService.createGpsOAuthState(user, "state-2", GpsServiceType.GARMIN, futureExpiry);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(2, gpsOAuthStateRepository.count());
    }
  }

  /** The privacy policy (§6) announces both as deleted once expired: docs/LEDGER_DONE.md LEGAL-12. */
  @Nested
  class CleanupAbandonedPairingsAndChallenges {

    @Test
    void shouldDeleteExpiredDeviceCodesOnly() {
      dataService.createDeviceCode(domain.getId(), "EXPIRED1", Instant.now().minusSeconds(60));
      dataService.createDeviceCode(
          domain.getId(), "VALID001", Instant.now().plus(10, ChronoUnit.MINUTES));

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(1, deviceCodeRepository.count());
      assertTrue(deviceCodeRepository.findByUserCode("VALID001").isPresent());
    }

    @Test
    void shouldDeleteExpiredWebAuthnChallengesOnly() {
      dataService.createExpiredWebAuthnChallenge(
          user, "cleanup@example.com", "expired", WebAuthnChallengeType.REGISTRATION);
      dataService.createWebAuthnChallenge(
          null,
          "other@example.com",
          "valid",
          WebAuthnChallengeType.AUTHENTICATION,
          Instant.now().plus(5, ChronoUnit.MINUTES));

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(1, webAuthnChallengeRepository.count());
      assertTrue(webAuthnChallengeRepository.findValidByChallenge("valid").isPresent());
    }
  }

  /** docs/LEDGER_*.md API-201: what an application that no longer exists left behind. */
  @Nested
  class OrphanOAuthAccesses {

    private AuthSession session(User member, String deviceClient) {
      return testTokens.newSession(member, deviceClient);
    }

    private boolean exists(AuthSession session) {
      return QuarkusTransaction.requiringNew()
          .call(() -> authSessionRepository.findById(session.getId()) != null);
    }

    private void code(String clientId, Instant expiresAt) {
      QuarkusTransaction.requiringNew()
          .run(() -> {
            OAuthAuthorizationCode code = new OAuthAuthorizationCode();
            code.setCodeHash(UUID.randomUUID().toString());
            code.setClientId(clientId);
            code.setRedirectUri("https://app.example.org/cb");
            code.setCodeChallenge("c".repeat(43));
            code.setDomainId(domain.getId());
            code.setUser(
                authSessionRepository.getEntityManager().getReference(User.class, user.getId()));
            code.setExpiresAt(expiresAt);
            authSessionRepository.getEntityManager().persist(code);
          });
    }

    private long codes(String clientId) {
      return QuarkusTransaction.requiringNew()
          .call(() -> oauthAuthorizationCodeRepository.count("clientId", clientId));
    }

    @Test
    void anAccessWithoutItsClient_isRevokedAndDeletedInTheSamePass() {
      AuthSession orphan = session(user, AuthSession.OAUTH_CLIENT_PREFIX + "pdl_gone");

      authCleanupScheduler.cleanupExpiredAuthData();

      assertFalse(exists(orphan));
    }

    @Test
    void anAccessOfAClientOfTheSameDomain_staysAlongWithTheOtherKindsOfSession() {
      OAuthClient client = oauthClients.declare(user, "Carnet", "https://app.example.org/cb");
      AuthSession app = session(user, AuthSession.OAUTH_CLIENT_PREFIX + client.getClientId());
      AuthSession karoo = session(user, "karoo");
      AuthSession garmin = session(user, "garmin");
      AuthSession site = session(user, null);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertTrue(exists(app));
      assertTrue(exists(karoo));
      assertTrue(exists(garmin));
      assertTrue(exists(site));
    }

    @Test
    void anAccessOfAMemberOfAnotherDomainThanTheClient_isRevoked() {
      OAuthClient client = oauthClients.declare(user, "Carnet", "https://app.example.org/cb");
      Domain other =
          dataService.createDomain("other.example.com", "Other", "https://other.example.com");
      User foreign = dataService.createUser(other, "foreign@example.com", "Foreign");
      AuthSession crossed =
          session(foreign, AuthSession.OAUTH_CLIENT_PREFIX + client.getClientId());

      authCleanupScheduler.cleanupExpiredAuthData();

      assertFalse(exists(crossed));
    }

    @Test
    void aCodeOfAnUnknownClient_isDeleted_aKnownOrInternalOneStays() {
      OAuthClient client = oauthClients.declare(user, "Carnet", "https://app.example.org/cb");
      Instant later = Instant.now().plus(5, ChronoUnit.MINUTES);
      code("pdl_gone", later);
      code(client.getClientId(), later);
      code("alias:www.example.org", later);

      authCleanupScheduler.cleanupExpiredAuthData();

      assertEquals(0, codes("pdl_gone"));
      assertEquals(1, codes(client.getClientId()));
      assertEquals(1, codes("alias:www.example.org"));
    }
  }
}
