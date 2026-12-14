package fr.pedalons.service.auth;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Optional;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * A path to come back to on the site that receives it, by allow-list (docs/LEDGER_*.md API-269);
 * the mirror of the site's {@code lib/safeNextPath.ts}. Never an absolute URL, never {@code //host}.
 */
public final class SafeNextPath {

  private static final Pattern PATH =
      Pattern.compile("/(?![/\\\\])[A-Za-z0-9\\-._~!$&'()*+,;=:@%/?#]*");

  public static final int MAX_LENGTH = 1000;

  /** "." and "..", also percent-encoded: a browser resolves "%2e" like a dot. */
  private static final Pattern DOT_SEGMENT = Pattern.compile("(?i)(\\.|%2e){1,2}");

  private SafeNextPath() {}

  /**
   * The path itself if it stays on the site that receives it, else empty. It must also read as a
   * URI (a stray {@code %} or a second {@code #} does not), so that {@code URI.create(origin +
   * path)} never throws once the path has travelled in a cookie.
   */
  public static Optional<String> check(@Nullable String value) {
    if (value == null || value.length() > MAX_LENGTH || !PATH.matcher(value).matches()) {
      return Optional.empty();
    }
    // Dot segments resolve away in a browser: "/.//evil.example" is read as "//evil.example",
    // another
    // site. No path of ours holds one, nor an empty segment: both are refused outright.
    String path = value.split("[?#]", 2)[0];
    if (path.contains("//")) {
      return Optional.empty();
    }
    for (String segment : path.split("/")) {
      if (DOT_SEGMENT.matcher(segment).matches()) {
        return Optional.empty();
      }
    }
    try {
      new URI(value);
    } catch (URISyntaxException e) {
      return Optional.empty();
    }
    return Optional.of(value);
  }

  public static String orRoot(@Nullable String value) {
    return check(value).orElse("/");
  }
}
