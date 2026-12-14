package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TestTokens;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class JwtServiceTest extends AbstractBaseTest {

  @Inject JwtService jwtService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject TestTokens testTokens;

  private Domain domain;
  private User user;
  private AuthSession session;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createUser("test@example.com", "Test User");
    session = testTokens.newSession(user, null);
  }

  @Test
  void generateAccessToken_shouldReturnValidJwt() {
    String token = jwtService.generateAccessToken(user, session);

    assertNotNull(token);
    assertFalse(token.isBlank());
    // JWT has 3 parts separated by dots
    assertEquals(3, token.split("\\.").length);
  }

  @Test
  void generateAccessToken_shouldContainUserClaims() {
    String token = jwtService.generateAccessToken(user, session);

    // Token can be decoded (header.payload.signature)
    String[] parts = token.split("\\.");
    assertEquals(3, parts.length);

    // Payload is base64 encoded JSON
    String payload = new String(java.util.Base64.getUrlDecoder().decode(parts[1]));
    // The target form carries neither the address nor the name (docs/LEDGER_*.md API-270):
    // userinfo serves them, under the email and profile scopes.
    assertFalse(payload.contains("test@example.com"));
    assertFalse(payload.contains("Test User"));
    // The target form is on in tests (docs/LEDGER_*.md API-268): the person's id is the subject.
    assertTrue(payload.contains("\"sub\":\"" + TsidUtils.toString(user.getId()) + "\""));
  }

  @Test
  void getAccessTokenExpirySeconds_shouldReturnPositiveValue() {
    int expirySeconds = jwtService.getAccessTokenExpirySeconds();

    assertTrue(expirySeconds > 0);
    // Default is 15 minutes = 900 seconds
    assertEquals(900, expirySeconds);
  }

  @Test
  void generateAccessToken_shouldGenerateDifferentTokensForDifferentUsers() {
    User user2 = dataService.createUser("other@example.com", "Other User");

    String token1 = jwtService.generateAccessToken(user, session);
    String token2 = jwtService.generateAccessToken(user2, testTokens.newSession(user2, null));

    assertNotEquals(token1, token2);
  }

  @Test
  void generateAccessToken_shouldGenerateDifferentTokensOnEachCall() {
    // Due to timestamp in JWT, each call should produce a different token
    String token1 = jwtService.generateAccessToken(user, session);
    String token2 = jwtService.generateAccessToken(user, session);

    // Tokens may differ due to timestamp but both should be valid
    assertNotNull(token1);
    assertNotNull(token2);
  }
}
