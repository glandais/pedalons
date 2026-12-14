package fr.pedalons.service.auth;

import fr.pedalons.service.security.annotation.Public;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Optional;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * The cookie binding a browser to the central sign-in it started on an alias (docs/LEDGER_*.md
 * API-269): {@code 1.<alias tsid>.<state>.<verifier>.<base64url(next)>}. Neither signed nor
 * encrypted on purpose; what matters is who can set it, which the {@code __Host-} prefix settles
 * (no Domain, Secure, Path=/): a neighbouring sub-domain cannot plant its own.
 */
public final class CentralSignInCookie {

  public static final String SECURE_NAME = "__Host-central_signin";
  public static final String PLAIN_NAME = "central_signin";
  public static final String VERSION = "1";

  private static final Pattern TSID = Pattern.compile("[0-9a-z]{13}");
  private static final Pattern RANDOM = Pattern.compile("[A-Za-z0-9_-]{43}");
  private static final Pattern BASE64URL = Pattern.compile("[A-Za-z0-9_-]*");

  private CentralSignInCookie() {}

  public record Parsed(String aliasTsid, String state, String verifier, String next) {}

  /** {@code __Host-central_signin} when the cookie is Secure, the plain name otherwise (dev, test). */
  @Public
  public static String name(boolean secure) {
    return secure ? SECURE_NAME : PLAIN_NAME;
  }

  public static String format(String aliasTsid, String state, String verifier, String next) {
    return String.join(
        ".",
        VERSION,
        aliasTsid,
        state,
        verifier,
        Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString(next.getBytes(StandardCharsets.UTF_8)));
  }

  /** Empty unless the value is exactly of the form {@link #format} writes, with a safe path. */
  public static Optional<Parsed> parse(@Nullable String raw) {
    if (raw == null) {
      return Optional.empty();
    }
    String[] parts = raw.split("\\.", -1);
    if (parts.length != 5
        || !VERSION.equals(parts[0])
        || !TSID.matcher(parts[1]).matches()
        || !RANDOM.matcher(parts[2]).matches()
        || !RANDOM.matcher(parts[3]).matches()
        || !BASE64URL.matcher(parts[4]).matches()) {
      return Optional.empty();
    }
    String next;
    try {
      next = new String(Base64.getUrlDecoder().decode(parts[4]), StandardCharsets.UTF_8);
    } catch (IllegalArgumentException e) {
      return Optional.empty();
    }
    return SafeNextPath.check(next).map(n -> new Parsed(parts[1], parts[2], parts[3], n));
  }
}
