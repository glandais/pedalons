package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.*;

import com.webauthn4j.converter.AttestationObjectConverter;
import com.webauthn4j.converter.AttestedCredentialDataConverter;
import com.webauthn4j.converter.util.ObjectConverter;
import com.webauthn4j.data.attestation.AttestationObject;
import com.webauthn4j.data.attestation.authenticator.AAGUID;
import com.webauthn4j.data.attestation.authenticator.AttestedCredentialData;
import com.webauthn4j.data.attestation.authenticator.AuthenticatorData;
import com.webauthn4j.data.attestation.authenticator.EC2COSEKey;
import com.webauthn4j.data.attestation.statement.COSEAlgorithmIdentifier;
import com.webauthn4j.data.attestation.statement.NoneAttestationStatement;
import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.auth.Passkey;
import fr.pedalons.domain.auth.WebAuthnChallenge;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.auth.response.PasskeyDto;
import fr.pedalons.enums.WebAuthnChallengeType;
import fr.pedalons.repository.auth.PasskeyRepository;
import fr.pedalons.repository.auth.WebAuthnChallengeRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.ResolvedSite;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class PasskeyServiceTest extends AbstractBaseTest {

  @Inject PasskeyService passkeyService;
  @Inject PasskeyRepository passkeyRepository;
  @Inject WebAuthnChallengeRepository challengeRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext pedalonsContext;

  private Domain domain;
  private User user;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    user = dataService.createVerifiedUser("passkey@example.com", "Passkey User");
    pedalonsContext.setUserForTest(user);
  }

  // --- generateRegistrationOptions tests ---

  @Test
  void generateRegistrationOptions_shouldReturnValidOptions() {
    Map<String, Object> options = passkeyService.generateRegistrationOptions();

    assertNotNull(options.get("challenge"));
    assertNotNull(options.get("rp"));
    assertNotNull(options.get("user"));
    assertNotNull(options.get("pubKeyCredParams"));
    assertEquals(60000, options.get("timeout"));
    assertEquals("none", options.get("attestation"));
    @SuppressWarnings("unchecked")
    Map<String, Object> selection = (Map<String, Object>) options.get("authenticatorSelection");
    assertEquals("required", selection.get("userVerification"));

    @SuppressWarnings("unchecked")
    Map<String, Object> rpInfo = (Map<String, Object>) options.get("rp");
    assertNotNull(rpInfo.get("id"));
    assertNotNull(rpInfo.get("name"));

    @SuppressWarnings("unchecked")
    Map<String, Object> userInfo = (Map<String, Object>) options.get("user");
    assertEquals(user.getEmail(), userInfo.get("name"));
    assertEquals(user.getDisplayName(), userInfo.get("displayName"));
  }

  @Test
  void generateRegistrationOptions_shouldCreateChallenge() {
    passkeyService.generateRegistrationOptions();

    Optional<WebAuthnChallenge> challenge =
        challengeRepository.findValidByUserIdAndType(
            user.getId(), WebAuthnChallengeType.REGISTRATION);

    assertTrue(challenge.isPresent());
    assertEquals(WebAuthnChallengeType.REGISTRATION, challenge.get().getChallengeType());
    assertNotNull(challenge.get().getChallenge());
  }

  @Test
  @Transactional
  void generateRegistrationOptions_shouldDeleteOldChallenges() {
    // Create old challenge
    Instant expiresAt = Instant.now().plus(5, ChronoUnit.MINUTES);
    dataService.createWebAuthnChallenge(
        user, user.getEmail(), "old-challenge", WebAuthnChallengeType.REGISTRATION, expiresAt);

    passkeyService.generateRegistrationOptions();

    // Old challenge should be deleted, only new one exists
    List<WebAuthnChallenge> challenges = challengeRepository.listAll();
    assertEquals(1, challenges.size());
    assertNotEquals("old-challenge", challenges.getFirst().getChallenge());
  }

  @Test
  void generateRegistrationOptions_shouldExcludeExistingCredentials() {
    // Create existing passkey
    dataService.createPasskey(user, "existing-cred".getBytes(), "key".getBytes());

    Map<String, Object> options = passkeyService.generateRegistrationOptions();

    @SuppressWarnings("unchecked")
    List<Map<String, Object>> excludeCredentials =
        (List<Map<String, Object>>) options.get("excludeCredentials");
    assertNotNull(excludeCredentials);
    assertEquals(1, excludeCredentials.size());
    assertEquals("public-key", excludeCredentials.getFirst().get("type"));
  }

  @Test
  void generateRegistrationOptions_shouldNotIncludeExcludeCredentialsIfEmpty() {
    Map<String, Object> options = passkeyService.generateRegistrationOptions();

    assertNull(options.get("excludeCredentials"));
  }

  // --- generateAuthenticationOptions tests ---

  @Test
  void generateAuthenticationOptions_shouldReturnValidOptions() {
    Map<String, Object> options = passkeyService.generateAuthenticationOptions(user.getEmail());

    assertNotNull(options.get("challenge"));
    assertNotNull(options.get("rpId"));
    assertEquals(60000, options.get("timeout"));
    assertEquals("required", options.get("userVerification"));
  }

  @Test
  void generateAuthenticationOptions_shouldCreateChallenge() {
    passkeyService.generateAuthenticationOptions(user.getEmail());

    Optional<WebAuthnChallenge> challenge =
        challengeRepository.findValidByEmailAndType(
            user.getEmail(), WebAuthnChallengeType.AUTHENTICATION);

    assertTrue(challenge.isPresent());
    assertEquals(WebAuthnChallengeType.AUTHENTICATION, challenge.get().getChallengeType());
  }

  @Test
  void generateAuthenticationOptions_withNullEmail_shouldWork() {
    Map<String, Object> options = passkeyService.generateAuthenticationOptions(null);

    assertNotNull(options.get("challenge"));
    assertNull(options.get("allowCredentials"));
  }

  @Test
  void generateAuthenticationOptions_shouldIncludeAllowCredentials() {
    dataService.createPasskey(user, "cred-1".getBytes(), "key".getBytes());

    Map<String, Object> options = passkeyService.generateAuthenticationOptions(user.getEmail());

    @SuppressWarnings("unchecked")
    List<Map<String, Object>> allowCredentials =
        (List<Map<String, Object>>) options.get("allowCredentials");
    assertNotNull(allowCredentials);
    assertEquals(1, allowCredentials.size());
  }

  @Test
  void generateAuthenticationOptions_shouldNotIncludeAllowCredentialsForUnknownEmail() {
    Map<String, Object> options =
        passkeyService.generateAuthenticationOptions("unknown@example.com");

    assertNull(options.get("allowCredentials"));
  }

  // --- verifyRegistration tests ---

  @Test
  void verifyRegistration_shouldThrowForInvalidChallenge() {
    Map<String, Object> response = Map.of();

    assertThrows(
        BadRequestException.class,
        () -> passkeyService.verifyRegistration(response, "Test Device"));
  }

  @Test
  void verifyRegistration_shouldThrowForExpiredChallenge() {
    dataService.createExpiredWebAuthnChallenge(
        user, user.getEmail(), "expired-challenge", WebAuthnChallengeType.REGISTRATION);
    Map<String, Object> response = Map.of();

    assertThrows(
        BadRequestException.class,
        () -> passkeyService.verifyRegistration(response, "Test Device"));
  }

  @Test
  void verifyRegistration_shouldThrowForWrongChallengeType() {
    // Create authentication challenge instead of registration
    dataService.createWebAuthnChallenge(
        user,
        user.getEmail(),
        "auth-challenge",
        WebAuthnChallengeType.AUTHENTICATION,
        Instant.now().plus(5, ChronoUnit.MINUTES));
    Map<String, Object> response = Map.of();

    assertThrows(
        BadRequestException.class,
        () -> passkeyService.verifyRegistration(response, "Test Device"));
  }

  @Test
  void verifyRegistration_shouldThrowForMalformedResponse() {
    // Create valid challenge
    dataService.createWebAuthnChallenge(
        user,
        user.getEmail(),
        "valid-challenge",
        WebAuthnChallengeType.REGISTRATION,
        Instant.now().plus(5, ChronoUnit.MINUTES));
    // Malformed response missing required fields
    Map<String, Object> response = Map.of("response", Map.of());

    assertThrows(
        BadRequestException.class,
        () -> passkeyService.verifyRegistration(response, "Test Device"));
  }

  @Test
  void verifyRegistration_shouldDeleteChallengeAfterAttempt() {
    dataService.createWebAuthnChallenge(
        user,
        user.getEmail(),
        "one-time-challenge",
        WebAuthnChallengeType.REGISTRATION,
        Instant.now().plus(5, ChronoUnit.MINUTES));
    Map<String, Object> response = Map.of("response", Map.of());

    // First attempt - challenge exists but response is invalid
    assertThrows(
        BadRequestException.class,
        () -> passkeyService.verifyRegistration(response, "Test Device"));

    // Challenge should be deleted, so second attempt fails with "invalid challenge"
    assertThrows(
        BadRequestException.class,
        () -> passkeyService.verifyRegistration(response, "Test Device"));

    // Verify no registration challenges exist
    assertTrue(
        challengeRepository
            .findValidByUserIdAndType(user.getId(), WebAuthnChallengeType.REGISTRATION)
            .isEmpty());
  }

  // --- verifyAuthentication tests ---

  @Test
  void verifyAuthentication_shouldThrowForUnknownCredential() {
    Map<String, Object> response =
        Map.of(
            "id",
            "dW5rbm93bg", // "unknown" in base64
            "response",
            Map.of(
                "clientDataJSON", "e30", // "{}" in base64
                "authenticatorData", "AAAA",
                "signature", "AAAA"));

    assertThrows(NotFoundException.class, () -> passkeyService.verifyAuthentication(response));
  }

  @Test
  void verifyAuthentication_shouldThrowForMalformedResponse() {
    // Create passkey and challenge
    dataService.createPasskey(user, "cred-id".getBytes(), "key".getBytes());
    dataService.createWebAuthnChallenge(
        user,
        user.getEmail(),
        "auth-challenge",
        WebAuthnChallengeType.AUTHENTICATION,
        Instant.now().plus(5, ChronoUnit.MINUTES));

    // Malformed response
    Map<String, Object> response = Map.of("id", "invalid");

    assertThrows(ForbiddenException.class, () -> passkeyService.verifyAuthentication(response));
  }

  @Test
  void verifyAuthentication_shouldThrowForMissingResponseField() {
    Map<String, Object> response = Map.of("id", "dW5rbm93bg");

    assertThrows(ForbiddenException.class, () -> passkeyService.verifyAuthentication(response));
  }

  // --- listPasskeys tests ---

  @Test
  void listPasskeys_shouldReturnUserPasskeys() {
    dataService.createPasskey(user, "cred-1".getBytes(), "key-1".getBytes());
    dataService.createPasskey(user, "cred-2".getBytes(), "key-2".getBytes());

    List<PasskeyDto> passkeys = passkeyService.listPasskeys();

    assertEquals(2, passkeys.size());
  }

  @Test
  void listPasskeys_shouldReturnEmptyForUserWithNoPasskeys() {
    List<PasskeyDto> passkeys = passkeyService.listPasskeys();

    assertTrue(passkeys.isEmpty());
  }

  @Test
  void listPasskeys_shouldIgnoreDeletedPasskeys() {
    dataService.createPasskey(user, "active".getBytes(), "key".getBytes());
    Passkey deletedPasskey =
        dataService.createPasskey(user, "deleted".getBytes(), "key".getBytes());
    dataService.deletePasskey(deletedPasskey);

    List<PasskeyDto> passkeys = passkeyService.listPasskeys();

    assertEquals(1, passkeys.size());
  }

  // --- deletePasskey tests ---

  @Test
  void deletePasskey_shouldSoftDeletePasskey() {
    Passkey passkey = dataService.createPasskey(user, "to-delete".getBytes(), "key".getBytes());

    passkeyService.deletePasskey(passkey.getId());

    assertTrue(passkeyRepository.findByIdAndUserId(passkey.getId(), user.getId()).isEmpty());
  }

  @Test
  void deletePasskey_shouldThrowForNonexistentPasskey() {
    assertThrows(NotFoundException.class, () -> passkeyService.deletePasskey(999999L));
  }

  @Test
  void deletePasskey_shouldThrowForWrongUser() {
    User otherUser = dataService.createVerifiedUser("other@example.com", "Other");
    Passkey passkey = dataService.createPasskey(user, "cred".getBytes(), "key".getBytes());

    pedalonsContext.setUserForTest(otherUser);
    assertThrows(NotFoundException.class, () -> passkeyService.deletePasskey(passkey.getId()));
  }

  @Test
  void deletePasskey_shouldThrowForAlreadyDeletedPasskey() {
    Passkey passkey = dataService.createPasskey(user, "deleted".getBytes(), "key".getBytes());
    dataService.deletePasskey(passkey);

    assertThrows(NotFoundException.class, () -> passkeyService.deletePasskey(passkey.getId()));
  }

  // --- user verification (ledger SEC-60) ---

  @Test
  void verifyRegistration_withoutUserVerification_isRefusedWithItsOwnCode() throws Exception {
    Map<String, Object> options = passkeyService.generateRegistrationOptions();

    BadRequestException refused =
        assertThrows(
            BadRequestException.class,
            () ->
                passkeyService.verifyRegistration(
                    registrationResponse((String) options.get("challenge"), false), "Clé"));

    assertEquals("PASSKEY_USER_VERIFICATION_REQUIRED", refused.getMessage());
    assertTrue(passkeyRepository.findByUserId(user.getId()).isEmpty());
  }

  @Test
  void verifyRegistration_withUserVerification_isAccepted() throws Exception {
    Map<String, Object> options = passkeyService.generateRegistrationOptions();

    passkeyService.verifyRegistration(
        registrationResponse((String) options.get("challenge"), true), "Clé");

    assertEquals(1, passkeyRepository.findByUserId(user.getId()).size());
  }

  @Test
  void verifyRegistration_sameCredentialTwice_isRefusedWithPasskeyAlreadyRegistered()
      throws Exception {
    byte[] credentialId = new byte[16];
    new java.security.SecureRandom().nextBytes(credentialId);
    String first = (String) passkeyService.generateRegistrationOptions().get("challenge");
    passkeyService.verifyRegistration(registrationResponse(first, true, credentialId), "Clé");

    String second = (String) passkeyService.generateRegistrationOptions().get("challenge");
    BadRequestException refused =
        assertThrows(
            BadRequestException.class,
            () ->
                passkeyService.verifyRegistration(
                    registrationResponse(second, true, credentialId), "Clé bis"));

    assertEquals("PASSKEY_ALREADY_REGISTERED", refused.getMessage());
    assertEquals(1, passkeyRepository.findByUserId(user.getId()).size());
  }

  @Test
  void verifyAuthentication_withoutUserVerification_isRefusedWithItsOwnCode() throws Exception {
    SoftAuthenticator device = registerSoftPasskey();

    Map<String, Object> assertion = assertionOf(device, false);

    ForbiddenException refused =
        assertThrows(
            ForbiddenException.class, () -> passkeyService.verifyAuthentication(assertion));
    assertEquals("PASSKEY_USER_VERIFICATION_REQUIRED", refused.getMessage());
  }

  @Test
  void verifyAuthentication_withUserVerification_isAccepted() throws Exception {
    SoftAuthenticator device = registerSoftPasskey();

    User authenticated = passkeyService.verifyAuthentication(assertionOf(device, true));

    assertEquals(user.getId(), authenticated.getId());
  }

  // --- software authenticator ---

  private static final Base64.Encoder B64URL = Base64.getUrlEncoder().withoutPadding();

  private record SoftAuthenticator(KeyPair keyPair, byte[] credentialId, byte[] rpIdHash) {}

  private AttestedCredentialData newCredential(KeyPair keyPair, byte[] credentialId) {
    return new AttestedCredentialData(
        AAGUID.ZERO,
        credentialId,
        EC2COSEKey.create((ECPublicKey) keyPair.getPublic(), COSEAlgorithmIdentifier.ES256));
  }

  private byte[] rpIdHash() throws Exception {
    return MessageDigest.getInstance("SHA-256")
        .digest(domainResolver.getResolvedSite().effectiveHost().getBytes(StandardCharsets.UTF_8));
  }

  private String clientData(String type, String challenge) {
    ResolvedSite site = domainResolver.getResolvedSite();
    return "{\"type\":\""
        + type
        + "\",\"challenge\":\""
        + challenge
        + "\",\"origin\":\""
        + site.effectiveBaseUrl()
        + "\",\"crossOrigin\":false}";
  }

  private Map<String, Object> registrationResponse(String challenge, boolean userVerified)
      throws Exception {
    byte[] credentialId = new byte[16];
    new java.security.SecureRandom().nextBytes(credentialId);
    return registrationResponse(challenge, userVerified, credentialId);
  }

  private Map<String, Object> registrationResponse(
      String challenge, boolean userVerified, byte[] credentialId) throws Exception {
    KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
    generator.initialize(new ECGenParameterSpec("secp256r1"));
    KeyPair keyPair = generator.generateKeyPair();

    byte flags =
        (byte)
            (AuthenticatorData.BIT_UP
                | AuthenticatorData.BIT_AT
                | (userVerified ? AuthenticatorData.BIT_UV : 0));
    AttestationObject attestation =
        new AttestationObject(
            new AuthenticatorData<>(rpIdHash(), flags, 0, newCredential(keyPair, credentialId)),
            new NoneAttestationStatement());
    byte[] attestationBytes =
        new AttestationObjectConverter(new ObjectConverter()).convertToBytes(attestation);

    Map<String, Object> inner = new LinkedHashMap<>();
    inner.put(
        "clientDataJSON",
        B64URL.encodeToString(
            clientData("webauthn.create", challenge).getBytes(StandardCharsets.UTF_8)));
    inner.put("attestationObject", B64URL.encodeToString(attestationBytes));
    Map<String, Object> response = new LinkedHashMap<>();
    response.put("id", B64URL.encodeToString(credentialId));
    response.put("type", "public-key");
    response.put("response", inner);
    return response;
  }

  private SoftAuthenticator registerSoftPasskey() throws Exception {
    KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
    generator.initialize(new ECGenParameterSpec("secp256r1"));
    KeyPair keyPair = generator.generateKeyPair();
    byte[] credentialId = new byte[16];
    new java.security.SecureRandom().nextBytes(credentialId);
    byte[] publicKeyBytes =
        new AttestedCredentialDataConverter(new ObjectConverter())
            .convert(newCredential(keyPair, credentialId));
    dataService.createPasskey(user, credentialId, publicKeyBytes);
    return new SoftAuthenticator(keyPair, credentialId, rpIdHash());
  }

  private Map<String, Object> assertionOf(SoftAuthenticator device, boolean userVerified)
      throws Exception {
    String challenge = (String) passkeyService.generateAuthenticationOptions(null).get("challenge");
    byte[] clientDataBytes = clientData("webauthn.get", challenge).getBytes(StandardCharsets.UTF_8);

    ByteArrayOutputStream authData = new ByteArrayOutputStream();
    authData.write(device.rpIdHash());
    authData.write(AuthenticatorData.BIT_UP | (userVerified ? AuthenticatorData.BIT_UV : 0));
    authData.write(ByteBuffer.allocate(4).putInt(1).array());
    byte[] authenticatorData = authData.toByteArray();

    Signature signer = Signature.getInstance("SHA256withECDSA");
    signer.initSign(device.keyPair().getPrivate());
    signer.update(authenticatorData);
    signer.update(MessageDigest.getInstance("SHA-256").digest(clientDataBytes));

    Map<String, Object> inner = new LinkedHashMap<>();
    inner.put("clientDataJSON", B64URL.encodeToString(clientDataBytes));
    inner.put("authenticatorData", B64URL.encodeToString(authenticatorData));
    inner.put("signature", B64URL.encodeToString(signer.sign()));
    inner.put("userHandle", null);
    Map<String, Object> response = new LinkedHashMap<>();
    response.put("id", B64URL.encodeToString(device.credentialId()));
    response.put("rawId", B64URL.encodeToString(device.credentialId()));
    response.put("type", "public-key");
    response.put("response", inner);
    return response;
  }
}
