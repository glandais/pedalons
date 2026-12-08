package fr.pedalons.infrastructure.security;

import fr.pedalons.common.exception.InternalException;
import fr.pedalons.dto.error.ErrorCode;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Optional;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * AES-256-GCM encryption service for securing OAuth tokens at rest.
 *
 * <p>Two keys at most (docs/LEDGER_*.md AUD-10): everything is written with the current one, and a
 * value the current one does not open is tried with the other, {@code ENCRYPTION_KEY_PREVIOUS}, set
 * only while the key is being changed. GCM authenticates: the wrong key fails, it never yields
 * garbage. {@code GpsSecretsReencryption} rewrites what is left under the other key.
 */
@ApplicationScoped
public class TokenEncryptionService {

  private static final String ALGORITHM = "AES/GCM/NoPadding";
  private static final int GCM_TAG_LENGTH = 128;
  private static final int GCM_IV_LENGTH = 12;

  @ConfigProperty(name = "pedalons.encryption.key", defaultValue = "")
  String encryptionKeyBase64;

  @ConfigProperty(name = "pedalons.encryption.previous-key")
  Optional<String> previousKeyBase64 = Optional.empty();

  private SecretKey secretKey;
  private @Nullable SecretKey previousKey;

  /** Outside CDI, with these keys (base64): the tests of a rotation. */
  public static TokenEncryptionService withKeys(String current, @Nullable String previous) {
    TokenEncryptionService service = new TokenEncryptionService();
    service.encryptionKeyBase64 = current;
    service.previousKeyBase64 = Optional.ofNullable(previous);
    service.init();
    return service;
  }

  @PostConstruct
  void init() {
    if (encryptionKeyBase64.isEmpty()) {
      throw new IllegalStateException("Encryption key not configured (pedalons.encryption.key)");
    }
    this.secretKey = key(encryptionKeyBase64);
    this.previousKey = previousKeyBase64.filter(k -> !k.isBlank()).map(k -> key(k)).orElse(null);
  }

  private static SecretKey key(String base64) {
    byte[] keyBytes = Base64.getDecoder().decode(base64);
    if (keyBytes.length != 32) {
      throw new IllegalStateException("Encryption key must be 256 bits (32 bytes) base64 encoded");
    }
    return new SecretKeySpec(keyBytes, "AES");
  }

  /** Whether a second key is accepted: the key is being changed. */
  public boolean isRotating() {
    return previousKey != null;
  }

  /**
   * {@code encrypted} under the current key, or null when it already is.
   *
   * @throws InternalException when neither key opens it
   */
  public byte @Nullable [] reencrypted(byte[] encrypted) {
    try {
      decrypt(encrypted, secretKey);
      return null;
    } catch (GeneralSecurityException | RuntimeException e) {
      return encrypt(decrypt(encrypted));
    }
  }

  /**
   * Encrypts a token string using AES-256-GCM.
   * The returned bytes contain: IV (12 bytes) + ciphertext + auth tag.
   */
  public byte[] encrypt(String plaintext) {
    try {
      byte[] iv = new byte[GCM_IV_LENGTH];
      new SecureRandom().nextBytes(iv);

      Cipher cipher = Cipher.getInstance(ALGORITHM);
      GCMParameterSpec parameterSpec = new GCMParameterSpec(GCM_TAG_LENGTH, iv);
      cipher.init(Cipher.ENCRYPT_MODE, secretKey, parameterSpec);

      byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));

      // Prepend IV to ciphertext
      byte[] result = new byte[iv.length + ciphertext.length];
      System.arraycopy(iv, 0, result, 0, iv.length);
      System.arraycopy(ciphertext, 0, result, iv.length, ciphertext.length);

      return result;
    } catch (Exception e) {
      throw new InternalException(ErrorCode.ENCRYPTION_FAILED, e);
    }
  }

  /**
   * Decrypts bytes encrypted by this service.
   * Expects: IV (12 bytes) + ciphertext + auth tag.
   */
  public String decrypt(byte[] encrypted) {
    try {
      return decrypt(encrypted, secretKey);
    } catch (GeneralSecurityException | RuntimeException e) {
      SecretKey other = previousKey;
      if (other != null) {
        try {
          return decrypt(encrypted, other);
        } catch (GeneralSecurityException | RuntimeException ignored) {
          // Neither key: the first failure is the one to report.
        }
      }
      throw new InternalException(ErrorCode.DECRYPTION_FAILED, e);
    }
  }

  private static String decrypt(byte[] encrypted, SecretKey key) throws GeneralSecurityException {
    Cipher cipher = Cipher.getInstance(ALGORITHM);
    cipher.init(
        Cipher.DECRYPT_MODE,
        key,
        new GCMParameterSpec(GCM_TAG_LENGTH, encrypted, 0, GCM_IV_LENGTH));
    byte[] plaintext = cipher.doFinal(encrypted, GCM_IV_LENGTH, encrypted.length - GCM_IV_LENGTH);
    return new String(plaintext, StandardCharsets.UTF_8);
  }
}
