package fr.pedalons.service.auth;

import fr.pedalons.dto.auth.response.AuthResult;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.ResolvedSite;
import fr.pedalons.service.security.annotation.Public;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.NewCookie;
import jakarta.ws.rs.core.Response;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * Builds and reads the session cookie. Single source of truth for its name and attributes, shared
 * by {@code AuthResource}, {@code PasskeyResource}, {@code CentralSignInResource}, {@code
 * PedalonsQueryContext} and {@code CrossSiteRequestFilter}.
 *
 * <p>Its name depends on {@code pedalons.auth.cookie.secure}: {@code __Host-refresh_token} when
 * Secure (the prefix makes the browser refuse a cookie that carries a {@code Domain} or is not
 * {@code Secure} with {@code Path=/}, so a neighbouring sub-domain cannot plant a session of its
 * own: login CSRF, ledger SEC-61), plain {@code refresh_token} otherwise (dev, test over http).
 * Same pattern as {@link CentralSignInCookie#name(boolean)}.
 *
 * <p>Reading goes through {@link #select} alone: a cookie under the current name is the only one
 * that counts, even blank or invalid. Only when it is absent, Secure is on and the request is not
 * on a team alias, the old plain name is still accepted, for the 30 days of a session's life; it
 * disappears in a later release.
 *
 * <p>The cookie is scoped to {@code /} — not {@code /api} — because the SSR server needs to see it
 * on the HTML document request in order to render the page for the logged-in user. Same reason for
 * {@code SameSite=Lax} (see {@code pedalons.auth.cookie.same-site}): {@code Strict} would withhold
 * the cookie on any navigation coming from another site, and those arrivals would render anonymous.
 *
 * <p>Relaxing to {@code Lax} removes what used to be the only CSRF defence, hence {@link
 * fr.pedalons.service.security.CrossSiteRequestFilter}.
 */
@ApplicationScoped
public class RefreshTokenCookieFactory {

  /** The name before SEC-61, still read (never on an alias) and always removed when Secure. */
  public static final String REFRESH_TOKEN_COOKIE = "refresh_token";

  public static final String SECURE_NAME = "__Host-refresh_token";

  /** Path the cookie used to be issued on, before SSR needed to read it. */
  private static final String LEGACY_PATH = "/api";

  private static final String PATH = "/";

  @Inject DomainResolver domainResolver;

  @ConfigProperty(name = "pedalons.auth.refresh-token.expiry-days", defaultValue = "30")
  int refreshTokenExpiryDays;

  @ConfigProperty(name = "pedalons.auth.cookie.secure", defaultValue = "true")
  boolean cookieSecure;

  @ConfigProperty(name = "pedalons.auth.cookie.same-site", defaultValue = "lax")
  String cookieSameSite;

  /** The cookie's name: {@code __Host-refresh_token} when Secure, else {@code refresh_token}. */
  public static String name(boolean secure) {
    return secure ? SECURE_NAME : REFRESH_TOKEN_COOKIE;
  }

  /** The name this server issues under, for its configuration. */
  public String currentName() {
    return name(cookieSecure);
  }

  /**
   * The one reading rule. {@code lookup} gives the value of the cookie of a name, or null when the
   * request carries none.
   *
   * <p>The current name, when present, alone counts: its value is returned even when blank, and
   * the old name is then never looked at. When it is absent the old plain name is read only if
   * Secure is on (otherwise both names are the same) and {@code oldNameAllowed}, which the caller
   * sets to false on a team alias and on an unresolved site.
   *
   * @return the value of the cookie that counts, possibly blank, or null when none does
   */
  public static @Nullable String select(
      boolean secure, boolean oldNameAllowed, Function<String, @Nullable String> lookup) {
    String current = lookup.apply(name(secure));
    if (current != null) {
      return current;
    }
    if (secure && oldNameAllowed) {
      return lookup.apply(REFRESH_TOKEN_COOKIE);
    }
    return null;
  }

  /** Whether the request may be read under the old name: on the main site, never on an alias. */
  static boolean oldNameAllowed(@Nullable ResolvedSite site) {
    return site != null && site.aliasId() == null;
  }

  /** The session cookie of a request, blank included, or null: see {@link #select}. */
  public @Nullable String read(Function<String, @Nullable String> lookup) {
    return select(cookieSecure, oldNameAllowed(domainResolver.getResolvedSiteNullable()), lookup);
  }

  /**
   * {@link #read} on the raw {@code Cookie} header of a JAX-RS request, see {@link #cookieValue}.
   */
  public @Nullable String read(HttpHeaders headers) {
    return read(name -> cookieValue(headers, name));
  }

  /**
   * The value of the cookie of exactly this name in the raw {@code Cookie} header, split on {@code
   * ;} only. {@code HttpHeaders.getCookies()} also splits on commas, so a neighbouring sub-domain
   * could plant an ordinary cookie named {@code x} whose value {@code 1,__Host-refresh_token=evil}
   * and have the server read it as a {@code __Host-} cookie, defeating the prefix (ledger SEC-61).
   * Every read of a {@code __Host-} cookie goes through here. The first match wins; null when
   * absent.
   */
  @Public
  public static @Nullable String cookieValue(HttpHeaders headers, String name) {
    List<String> lines = headers.getRequestHeader(HttpHeaders.COOKIE);
    if (lines == null) {
      return null;
    }
    for (String line : lines) {
      for (String pair : line.split(";")) {
        int eq = pair.indexOf('=');
        if (eq < 0 || !pair.substring(0, eq).trim().equals(name)) {
          continue;
        }
        String value = pair.substring(eq + 1).trim();
        if (value.length() >= 2 && value.startsWith("\"") && value.endsWith("\"")) {
          value = value.substring(1, value.length() - 1);
        }
        return value;
      }
    }
    return null;
  }

  /** The session cookie's value when it holds a token (not blank), else null. */
  @Public
  public @Nullable String readToken(HttpHeaders headers) {
    String value = read(headers);
    return value == null || value.isBlank() ? null : value;
  }

  /** Whether a request carries the cookie under either name, whatever the site (CSRF filter). */
  public static boolean carriesAny(Function<String, @Nullable String> lookup) {
    return lookup.apply(SECURE_NAME) != null || lookup.apply(REFRESH_TOKEN_COOKIE) != null;
  }

  /**
   * The cookies to emit when issuing a session: the token itself, plus the removal of any {@code
   * path=/api} cookie left over from before the path change. Without that removal the browser
   * would send two same-named cookies on {@code /api/*}.
   *
   * <p>When Secure, the old plain name is removed on both paths too, so a browser holding both
   * names ends with the new one only. The real cookie always comes last.
   */
  @Public
  public NewCookie[] issue(String refreshToken) {
    // Removal first, real cookie last: browsers key cookies by name+path+domain so order is
    // irrelevant to them, but clients that index by name alone (RestAssured, some HTTP libraries)
    // keep the last one — which must be the one carrying the token.
    List<NewCookie> cookies = removals();
    cookies.add(build(currentName(), refreshToken, PATH, expirySeconds()));
    return cookies.toArray(NewCookie[]::new);
  }

  /**
   * The response of a sign-in: the cookie always, and the refresh token in the body only for a
   * client that has no cookie jar. A browser sends {@code Origin} on every {@code POST}, a native
   * app never does: when it is there the body is stripped of {@code refreshToken}, so a script of
   * the page cannot read the 30-day token that the {@code HttpOnly} cookie keeps out of its reach
   * (ledger SEC-56).
   */
  @Public
  public Response signedIn(AuthResult result, HttpHeaders headers) {
    boolean fromBrowser = headers.getHeaderString("Origin") != null;
    return Response.ok(
            fromBrowser
                ? result.response().toBuilder().refreshToken(null).build()
                : result.response())
        .cookie(issue(result.refreshToken()))
        .build();
  }

  /**
   * The cookies to emit when ending a session — both paths and, when Secure, both names, so nothing
   * survives a logout. A {@code __Host-} cookie is cleared with {@code Secure} and {@code Path=/}
   * like any other, or the browser would ignore the removal.
   */
  @Public
  public NewCookie[] revoke() {
    List<NewCookie> cookies = removals();
    cookies.add(build(currentName(), "", PATH, 0));
    return cookies.toArray(NewCookie[]::new);
  }

  /** What an issue or a revoke clears first: the {@code /api} leftovers, the old name if Secure. */
  private List<NewCookie> removals() {
    List<NewCookie> cookies = new ArrayList<>();
    if (cookieSecure) {
      cookies.add(build(REFRESH_TOKEN_COOKIE, "", PATH, 0));
    }
    cookies.add(build(REFRESH_TOKEN_COOKIE, "", LEGACY_PATH, 0));
    return cookies;
  }

  private int expirySeconds() {
    return refreshTokenExpiryDays * 24 * 60 * 60;
  }

  private NewCookie build(String name, String value, String path, int maxAge) {
    return new NewCookie.Builder(name)
        .value(value)
        .path(path)
        .maxAge(maxAge)
        .httpOnly(true)
        .secure(cookieSecure)
        .sameSite(parsedSameSite())
        .build();
  }

  private NewCookie.SameSite parsedSameSite() {
    try {
      return NewCookie.SameSite.valueOf(cookieSameSite.toUpperCase());
    } catch (IllegalArgumentException e) {
      throw new IllegalStateException(
          "Invalid pedalons.auth.cookie.same-site value: '"
              + cookieSameSite
              + "'. Valid values: STRICT, LAX, NONE",
          e);
    }
  }
}
