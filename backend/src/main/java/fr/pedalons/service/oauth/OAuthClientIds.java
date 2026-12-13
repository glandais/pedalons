package fr.pedalons.service.oauth;

import java.security.SecureRandom;
import java.util.HexFormat;

/** Public identifiers of declared applications (docs/LEDGER_*.md API-201). */
public final class OAuthClientIds {

  public static final String PREFIX = "pdl_";

  private static final SecureRandom RANDOM = new SecureRandom();

  private OAuthClientIds() {}

  /** pdl_ + 128 random bits in lowercase hex: 36 characters, URL-safe, nothing to escape. */
  public static String generate() {
    byte[] b = new byte[16];
    RANDOM.nextBytes(b);
    return PREFIX + HexFormat.of().formatHex(b);
  }
}
