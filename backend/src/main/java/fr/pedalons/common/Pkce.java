package fr.pedalons.common;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.regex.Pattern;

/** PKCE (RFC 7636), shared by the OAuth flow and the central sign-in (docs/LEDGER_*.md API-269). */
public final class Pkce {

  /** A code verifier, RFC 7636 §4.1: 43 to 128 unreserved characters. */
  public static final Pattern VERIFIER = Pattern.compile("^[A-Za-z0-9._~-]{43,128}$");

  private Pkce() {}

  /** {@code BASE64URL(SHA-256(ASCII(code_verifier)))}, RFC 7636 §4.2. */
  public static String challengeOf(String codeVerifier) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest(codeVerifier.getBytes(StandardCharsets.US_ASCII));
      return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 not available", e);
    }
  }
}
