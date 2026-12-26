package fr.pedalons.infrastructure.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.exception.InternalException;
import java.util.Arrays;
import java.util.Base64;
import org.junit.jupiter.api.Test;

/** The text of the messages at rest (docs/LEDGER_*.md MSG-1). */
class MessageCipherTest {

  private static final String OLD_KEY = key(1);
  private static final String NEW_KEY = key(2);

  private final MessageCipher before = MessageCipher.withKeys(OLD_KEY, null);
  private final MessageCipher during = MessageCipher.withKeys(NEW_KEY, OLD_KEY);
  private final MessageCipher after = MessageCipher.withKeys(NEW_KEY, null);

  private static String key(int value) {
    byte[] key = new byte[32];
    Arrays.fill(key, (byte) value);
    return Base64.getEncoder().encodeToString(key);
  }

  @Test
  void aTextComesBackAsItWas_andNeverTheSameBytesTwice() {
    byte[] stored = before.encrypt("À 8 h 🚲", 10, 20);
    assertEquals("À 8 h 🚲", before.decrypt(stored, 10, 20));
    assertFalse(Arrays.equals(stored, before.encrypt("À 8 h 🚲", 10, 20)));
  }

  @Test
  void aTextOpensOnlyInItsPlace() {
    byte[] stored = before.encrypt("Secret", 10, 20);
    assertThrows(InternalException.class, () -> before.decrypt(stored, 11, 20));
    assertThrows(InternalException.class, () -> before.decrypt(stored, 10, 21));
    assertThrows(InternalException.class, () -> before.decrypt(stored, 20, 10));
  }

  @Test
  void aTextTouchedOrCutShort_doesNotOpen() {
    byte[] stored = before.encrypt("Secret", 10, 20);
    for (int i = 0; i < stored.length; i++) {
      byte[] touched = stored.clone();
      touched[i] ^= 1;
      assertThrows(InternalException.class, () -> before.decrypt(touched, 10, 20));
      byte[] cut = Arrays.copyOf(stored, i);
      assertThrows(InternalException.class, () -> before.decrypt(cut, 10, 20));
    }
  }

  @Test
  void whileTheKeyChanges_bothAreReadAndTheNewOneIsWritten() {
    byte[] old = before.encrypt("Texte", 1, 2);
    assertEquals("Texte", during.decrypt(old, 1, 2));
    assertEquals("Texte", after.decrypt(during.encrypt("Texte", 1, 2), 1, 2));
    assertThrows(InternalException.class, () -> after.decrypt(old, 1, 2));

    byte[] moved = during.reencrypted(old, 1, 2);
    assertNotNull(moved);
    assertEquals("Texte", after.decrypt(moved, 1, 2));
    assertNull(during.reencrypted(moved, 1, 2));
    assertTrue(during.isRotating());
    assertFalse(after.isRotating());
  }

  /** Production has no key yet: the backend must start, and never keep a text in clear. */
  @Test
  void withoutAKey_itStartsAndRefusesToWrite() {
    MessageCipher none = MessageCipher.withKeys("", null);
    assertFalse(none.isConfigured());
    assertThrows(IllegalStateException.class, () -> none.encrypt("Texte", 1, 2));
  }

  @Test
  void aKeyOfTheWrongSize_isRefusedAtOnce() {
    String shortKey = Base64.getEncoder().encodeToString(new byte[16]);
    assertThrows(IllegalStateException.class, () -> MessageCipher.withKeys(shortKey, null));
  }
}
