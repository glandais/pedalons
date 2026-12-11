package fr.pedalons.service.feedback;

import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientErrorDto;
import fr.pedalons.dto.feedback.request.ClientLogEntryDto;
import fr.pedalons.enums.ClientPlatform;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * What is kept of a report sent without a session (docs/LEDGER_*.md ISSUE-5): no personal data.
 *
 * <p>An allow-list, where {@link LogRedactor} is a block-list: the context and the log are
 * <em>rebuilt</em> from what is recognised, whatever the client sent. Only the free text — message,
 * error, stack — is masked instead, since it is the report. A name someone typed cannot be
 * detected; the form asks not to.
 *
 * <p>The site and the app (docs/LEDGER_*.md ISSUE-11) send this reduced form already ({@code
 * visitorContext.ts}, {@code visitor_context.dart}), so that the preview tells the truth: the three
 * must agree, and reducing twice changes nothing.
 */
final class VisitorRedactor {

  static final int MAX_LOGS = 50;

  /** Something was here, and was cut. */
  private static final String CUT = "…";

  private static final Pattern BROWSER =
      Pattern.compile(
          "(Edge|Opera|Samsung Internet|Firefox|Chrome|Safari)( \\d{1,4})?"
              + "( · (Android|iOS|Windows|macOS|ChromeOS|Linux))?");

  private static final Pattern LOCALE = Pattern.compile("[a-z]{2}(-[A-Za-z]{2,4})?");

  private static final Pattern SEGMENT = Pattern.compile("[a-z][a-z-]{0,39}");

  /**
   * {@code POST /api/auth/login 500 INTERNAL_ERROR}: method, path, status or code, code. The app
   * writes an arrow before the outcome ({@code GET /api/x → 404 NOT_FOUND}), docs/LEDGER_*.md
   * ISSUE-11; the site's form is what is kept.
   */
  private static final Pattern HTTP_ENTRY =
      Pattern.compile(
          "([A-Z]{3,7}) (/\\S*) (?:→ )?(\\d{3}|[A-Za-z_]{1,40})( [A-Z][A-Z0-9_]{1,60})?");

  /** {@code Android 15 (SDK 35)}, {@code iOS 18.1.2}: the system and its major version. */
  private static final Pattern APP_OS = Pattern.compile("(Android|iOS|iPadOS) (\\d{1,3})\\b.*");

  /** A released version of the app: {@code 1.42.0}. */
  private static final Pattern APP_VERSION = Pattern.compile("\\d{1,4}\\.\\d{1,4}\\.\\d{1,4}");

  /** What an app's version becomes when it is not one. */
  static final String UNKNOWN_VERSION = "unknown";

  private static final Pattern URL =
      Pattern.compile("(?i)\\b[a-z][a-z0-9+.-]{1,20}://([^/\\s\"'<>()]*)([^\\s\"'<>()]*)");

  private static final Pattern PHONE =
      Pattern.compile(
          "(?<![\\w.])(?:(?:\\+|00)[1-9](?:[ .()-]{0,3}\\d){7,14}|0[1-9](?:["
              + " .-]?\\d{2}){4})(?!\\d)");

  private static final Pattern IPV4 =
      Pattern.compile("(?<![\\d.])\\d{1,3}(?:\\.\\d{1,3}){3}(?![\\d.]*\\d)");

  private static final Pattern IPV6 =
      Pattern.compile(
          "(?i)(?<![\\w:])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}"
              + "|(?=[0-9a-f:]{2,39}(?![\\w:]))(?=[0-9a-f:]{0,37}::)[0-9a-f:]{3,39})(?![\\w:])");

  private VisitorRedactor() {}

  /**
   * Platform, language, browser family or system, and screen.
   *
   * @param version the server's for the site, {@link #appVersion} of what the app sent otherwise:
   *     see {@code FeedbackService#trustedVersion} for why neither reopens an issue at will
   */
  static ClientContextDto context(ClientContextDto c, String version) {
    boolean site = c.platform() == ClientPlatform.WEB;
    return new ClientContextDto(
        c.platform(),
        version,
        null,
        // The app's equivalent of the browser family: no model, no build, no time zone.
        site ? null : os(c.osVersion()),
        null,
        site ? browser(c.userAgent()) : null,
        c.route() == null ? null : route(c.route()),
        c.locale() != null && LOCALE.matcher(c.locale()).matches() ? c.locale() : null,
        null,
        null);
  }

  /**
   * The version an app without a session claims, if it looks like one, else {@value
   * #UNKNOWN_VERSION}. Shown in the issue, never believed (docs/LEDGER_*.md ISSUE-11).
   */
  static String appVersion(@Nullable String version) {
    return version != null && APP_VERSION.matcher(version).matches() ? version : UNKNOWN_VERSION;
  }

  /** {@code Android 15 (SDK 35)} becomes {@code Android 15}, {@code iOS 18.1.2} {@code iOS 18}. */
  static @Nullable String os(@Nullable String osVersion) {
    if (osVersion == null) {
      return null;
    }
    Matcher m = APP_OS.matcher(osVersion);
    if (!m.matches()) {
      return null;
    }
    return ("Android".equals(m.group(1)) ? "Android" : "iOS") + " " + m.group(2);
  }

  static ClientErrorDto error(ClientErrorDto e) {
    return new ClientErrorDto(
        text(e.type()), text(e.message()), e.stack() == null ? null : text(e.stack()));
  }

  /** The failed API calls only, their paths reduced: the rest holds slugs and arbitrary text. */
  static List<ClientLogEntryDto> logs(List<ClientLogEntryDto> entries) {
    List<ClientLogEntryDto> kept =
        entries.stream().map(VisitorRedactor::logEntry).filter(Objects::nonNull).toList();
    return kept.subList(Math.max(0, kept.size() - MAX_LOGS), kept.size());
  }

  private static @Nullable ClientLogEntryDto logEntry(ClientLogEntryDto e) {
    Matcher m = HTTP_ENTRY.matcher(e.message());
    if (!"http".equals(e.source()) || !m.matches()) {
      return null;
    }
    String code = m.group(4) == null ? "" : m.group(4);
    return new ClientLogEntryDto(
        e.ts(),
        e.level(),
        e.source(),
        m.group(1) + " " + apiPath(m.group(2)) + " " + m.group(3) + code);
  }

  /** Free text: {@link LogRedactor}, plus addresses, phone numbers, and URLs but our own code's. */
  static String text(String text) {
    String s = LogRedactor.redact(text);
    s = URL.matcher(s).replaceAll(m -> Matcher.quoteReplacement(url(m.group(2))));
    // Before the IPv4s, which would take the first four groups of 01.23.45.67.89 and leave the
    // rest.
    s = PHONE.matcher(s).replaceAll(LogRedactor.REDACTED);
    s = IPV4.matcher(s).replaceAll(LogRedactor.REDACTED);
    return IPV6.matcher(s).replaceAll(LogRedactor.REDACTED);
  }

  /** {@code /assets/index-C9aa0Zz1.js:4:111} is where the code failed; anything else is redacted. */
  private static String url(String path) {
    return path.startsWith("/assets/") || path.startsWith("/src/")
        ? path.replaceFirst("[?#][^:]*", "")
        : LogRedactor.REDACTED;
  }

  /** {@code /equipes/mon-club/sorties} becomes {@code /equipes/…}. */
  static String route(String route) {
    List<String> segments = segments(route);
    if (segments.isEmpty()) {
      return "/";
    }
    if (!SEGMENT.matcher(segments.getFirst()).matches()) {
      return "/" + CUT;
    }
    return "/" + segments.getFirst() + (segments.size() > 1 ? "/" + CUT : "");
  }

  /** {@code /api/auth/…} in full, as it holds fixed words only; {@code /api/teams/…} otherwise. */
  static String apiPath(String path) {
    List<String> segments = segments(path);
    StringBuilder kept = new StringBuilder();
    for (int i = 0; i < segments.size(); i++) {
      String segment = segments.get(i);
      boolean fixed =
          i == 0 ? "api".equals(segment) : i == 1 || (i <= 4 && "auth".equals(segments.get(1)));
      if (!fixed || !SEGMENT.matcher(segment).matches()) {
        return kept.append('/').append(CUT).toString();
      }
      kept.append('/').append(segment);
    }
    return kept.isEmpty() ? "/" : kept.toString();
  }

  private static List<String> segments(String path) {
    List<String> segments = new ArrayList<>();
    for (String segment : path.split("[?#]", 2)[0].split("/")) {
      if (!segment.isEmpty()) {
        segments.add(segment);
      }
    }
    return segments;
  }

  /** {@code Chrome 103 · macOS}: what an old browser's bug is told by, and nothing that identifies. */
  static @Nullable String browser(@Nullable String userAgent) {
    if (userAgent == null) {
      return null;
    }
    if (BROWSER.matcher(userAgent).matches()) {
      return userAgent; // already reduced by the site
    }
    String family = family(userAgent);
    if (family == null) {
      return null;
    }
    String os = browserOs(userAgent);
    return family + (os == null ? "" : " · " + os);
  }

  /** In this order: every one of them also claims to be the next ones. */
  private static @Nullable String family(String ua) {
    String[][] tokens = {
      {"Edge", "(?:Edg|EdgA|EdgiOS)/(\\d{1,4})"},
      {"Opera", "OPR/(\\d{1,4})"},
      {"Samsung Internet", "SamsungBrowser/(\\d{1,4})"},
      {"Firefox", "(?:Firefox|FxiOS)/(\\d{1,4})"},
      {"Chrome", "(?:Chrome|CriOS)/(\\d{1,4})"},
      {"Safari", "Version/(\\d{1,4})\\S* (?:Mobile/\\S+ )?Safari/"},
    };
    for (String[] token : tokens) {
      Matcher m = Pattern.compile(token[1]).matcher(ua);
      if (m.find()) {
        return token[0] + " " + m.group(1);
      }
    }
    return null;
  }

  private static @Nullable String browserOs(String ua) {
    if (ua.contains("Android")) {
      return "Android";
    }
    if (ua.contains("iPhone") || ua.contains("iPad")) {
      return "iOS";
    }
    if (ua.contains("Windows")) {
      return "Windows";
    }
    if (ua.contains("Macintosh")) {
      return "macOS";
    }
    if (ua.contains("CrOS")) {
      return "ChromeOS";
    }
    return ua.contains("Linux") ? "Linux" : null;
  }
}
