package fr.pedalons.infrastructure.security;

import fr.pedalons.common.exception.InternalException;
import fr.pedalons.dto.error.ErrorCode;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import java.nio.ByteBuffer;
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
 * The text of the messages at rest (docs/LEDGER_*.md MSG-1): AES-256-GCM, under a key of its own.
 *
 * <p>What is stored: a format byte, the IV (12 bytes), the ciphertext and its tag. The
 * conversation and the message ids are authenticated with the text, so a row copied to another
 * conversation opens nowhere. It protects a dump, a backup, a query typed by hand — not a server
 * someone took over, which holds the key.
 *
 * <p>Same two keys as {@link TokenEncryptionService}: written with the current one, read with
 * either while it is being changed ({@code MessageReencryption}). <b>Without a key the backend
 * starts</b>, and any use fails: an environment that has no messaging needs none.
 */
@ApplicationScoped
public class MessageCipher {

  private static final String ALGORITHM = "AES/GCM/NoPadding";
  private static final byte FORMAT = 1;
  private static final int TAG_BITS = 128;
  private static final int IV_BYTES = 12;
  private static final int HEADER_BYTES = 1 + IV_BYTES;

  private final SecureRandom random = new SecureRandom();

  @ConfigProperty(name = "pedalons.messages.encryption.key")
  Optional<String> keyBase64 = Optional.empty();

  @ConfigProperty(name = "pedalons.messages.encryption.previous-key")
  Optional<String> previousKeyBase64 = Optional.empty();

  private @Nullable SecretKey currentKey;
  private @Nullable SecretKey previousKey;

  /** Outside CDI, with these keys (base64): the tests. */
  public static MessageCipher withKeys(@Nullable String current, @Nullable String previous) {
    MessageCipher cipher = new MessageCipher();
    cipher.keyBase64 = Optional.ofNullable(current);
    cipher.previousKeyBase64 = Optional.ofNullable(previous);
    cipher.init();
    return cipher;
  }

  @PostConstruct
  void init() {
    currentKey = key(keyBase64);
    previousKey = key(previousKeyBase64);
  }

  private static @Nullable SecretKey key(Optional<String> base64) {
    String value = base64.orElse("").strip();
    if (value.isEmpty()) {
      return null;
    }
    byte[] bytes = Base64.getDecoder().decode(value);
    if (bytes.length != 32) {
      throw new IllegalStateException(
          "pedalons.messages.encryption keys must be 256 bits (32 bytes), base64 encoded");
    }
    return new SecretKeySpec(bytes, "AES");
  }

  /** Whether this environment can keep messages at all. */
  public boolean isConfigured() {
    return currentKey != null;
  }

  /** Whether a second key is accepted: the key is being changed. */
  public boolean isRotating() {
    return currentKey != null && previousKey != null;
  }

  public byte[] encrypt(String text, long conversationId, long messageId) {
    try {
      byte[] iv = new byte[IV_BYTES];
      random.nextBytes(iv);
      Cipher cipher = Cipher.getInstance(ALGORITHM);
      cipher.init(Cipher.ENCRYPT_MODE, requireKey(), new GCMParameterSpec(TAG_BITS, iv));
      cipher.updateAAD(identity(conversationId, messageId));
      byte[] sealed = cipher.doFinal(text.getBytes(StandardCharsets.UTF_8));
      return ByteBuffer.allocate(HEADER_BYTES + sealed.length)
          .put(FORMAT)
          .put(iv)
          .put(sealed)
          .array();
    } catch (GeneralSecurityException e) {
      throw new InternalException(ErrorCode.ENCRYPTION_FAILED, e);
    }
  }

  /** @throws InternalException when no key opens it, or when it is not this message's text */
  public String decrypt(byte[] stored, long conversationId, long messageId) {
    SecretKey current = requireKey();
    try {
      return open(stored, current, conversationId, messageId);
    } catch (GeneralSecurityException | RuntimeException e) {
      SecretKey other = previousKey;
      if (other != null) {
        try {
          return open(stored, other, conversationId, messageId);
        } catch (GeneralSecurityException | RuntimeException ignored) {
          // Neither key: the first failure is the one to report.
        }
      }
      throw new InternalException(ErrorCode.DECRYPTION_FAILED, e);
    }
  }

  /** {@code stored} under the current key, or null when it already is. */
  public byte @Nullable [] reencrypted(byte[] stored, long conversationId, long messageId) {
    try {
      open(stored, requireKey(), conversationId, messageId);
      return null;
    } catch (GeneralSecurityException | RuntimeException e) {
      return encrypt(decrypt(stored, conversationId, messageId), conversationId, messageId);
    }
  }

  private SecretKey requireKey() {
    SecretKey key = currentKey;
    if (key == null) {
      throw new IllegalStateException(
          "No key for the messages (pedalons.messages.encryption.key, MESSAGES_ENCRYPTION_KEY)");
    }
    return key;
  }

  private static String open(byte[] stored, SecretKey key, long conversationId, long messageId)
      throws GeneralSecurityException {
    if (stored.length <= HEADER_BYTES || stored[0] != FORMAT) {
      throw new GeneralSecurityException("Not a message this version wrote");
    }
    Cipher cipher = Cipher.getInstance(ALGORITHM);
    cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, stored, 1, IV_BYTES));
    cipher.updateAAD(identity(conversationId, messageId));
    byte[] text = cipher.doFinal(stored, HEADER_BYTES, stored.length - HEADER_BYTES);
    return new String(text, StandardCharsets.UTF_8);
  }

  private static byte[] identity(long conversationId, long messageId) {
    return ByteBuffer.allocate(2 * Long.BYTES).putLong(conversationId).putLong(messageId).array();
  }
}
