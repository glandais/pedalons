package fr.pedalons.service.auth;

import static fr.pedalons.common.TokenUtils.constantTimeEquals;
import static fr.pedalons.common.TokenUtils.generateSecureToken;
import static fr.pedalons.common.TokenUtils.hashToken;

import fr.pedalons.common.Pkce;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.AuthToken;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.auth.central.CentralSignInAuthorizeRequest;
import fr.pedalons.dto.auth.central.CentralSignInRedirectDto;
import fr.pedalons.dto.auth.central.CentralSignInRequestDto;
import fr.pedalons.dto.auth.request.CentralReturnRequest;
import fr.pedalons.dto.auth.response.CentralContinuationDto;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.platform.DomainAliasRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.ResolvedSite;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.security.annotation.Public;
import io.quarkus.logging.Log;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * A team's own domain (a {@code DomainAlias}) signs in through its main site: the alias sends the
 * browser to the main site's sign-in screen, which hands a single-use code back to the alias, where
 * the server exchanges it against the cookie it set at the start (docs/LEDGER_*.md API-269, WEB-317).
 *
 * <p>The client is internal: {@code alias:<tsid of the alias>}, in no table, with one return URL
 * ({@link AliasUrls#callback}). PKCE and {@code state} are drawn by the backend at {@link #start}
 * and kept in the binding cookie ({@link CentralSignInCookie}); the verifier never leaves it.
 */
@ApplicationScoped
public class CentralSignInService {

  public static final String CLIENT_PREFIX = "alias:";

  /** The code lives two minutes: the redirection follows the issue at once. */
  public static final Duration CODE_EXPIRY = Duration.ofMinutes(2);

  private static final Pattern CLIENT_ID = Pattern.compile("^alias:([0-9a-z]{13})$");
  private static final Pattern STATE_OR_CHALLENGE = Pattern.compile("^[A-Za-z0-9_-]{43}$");
  private static final SecureRandom RANDOM = new SecureRandom();

  @Inject DomainResolver domainResolver;
  @Inject DomainAliasRepository domainAliasRepository;
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject UserRepository userRepository;
  @Inject PedalonsQueryContext pedalonsQueryContext;
  @Inject TokenSigner tokenSigner;
  @Inject AuthService authService;

  /** Where {@link #start} sends the browser, and the value of the binding cookie to set, if any. */
  public record Start(URI location, @Nullable String cookieValue) {
    // Explicit and @Public: the resource reads them, and ArchitectureTest wants every service
    // method it calls marked (docs/LEDGER_*.md API-269).
    @Public
    public URI location() {
      return location;
    }

    @Public
    public @Nullable String cookieValue() {
      return cookieValue;
    }
  }

  /** Where {@link #complete} sends the browser, and the new refresh token on success. */
  public record Completion(URI location, @Nullable String refreshToken) {
    @Public
    public URI location() {
      return location;
    }

    @Public
    public @Nullable String refreshToken() {
      return refreshToken;
    }
  }

  /** The alias and the path an e-mailed link brings back to. */
  public record CentralReturn(Long aliasId, String path) {
    /**
     * The hint put on the e-mailed link, {@code alias:<tsid>}: the alias only, never the path,
     * which may hold a secret such as an invitation's token (docs/LEDGER_*.md API-291).
     */
    public String site() {
      return CLIENT_PREFIX + TsidUtils.toString(aliasId);
    }
  }

  /** The modes {@link #start} relays to the main site's sign-in screen. */
  private static final Set<String> MODES = Set.of("register", "forgot");

  private record Validated(DomainAlias alias, String clientId, String callback) {}

  /** What the code row said, kept after the row is deleted. */
  private record Burned(
      Long domainId,
      String clientId,
      String redirectUri,
      String codeChallenge,
      Instant expiresAt,
      Long userId) {}

  // ---- start ----

  /**
   * On an alias: draws the state and the verifier, and sends the browser to the main site's
   * sign-in screen. On the main site: to its own sign-in page. Writes nothing in the database.
   */
  @Public
  public Start start(@Nullable String next, @Nullable String mode) {
    ResolvedSite site = domainResolver.getResolvedSite();
    String path = SafeNextPath.orRoot(next);
    String issuer = Issuers.of(site.domain());
    if (!site.isAlias()) {
      return new Start(URI.create(issuer + "/connexion?next=" + enc(path)), null);
    }
    String host = site.effectiveHost();
    Optional<String> origin = AliasUrls.origin(host, site.effectiveBaseUrl());
    if (origin.isEmpty()) {
      Log.errorf(
          "Alias %s: its base URL %s does not name its host, central sign-in unavailable",
          host, site.effectiveBaseUrl());
      return new Start(URI.create("https://" + host + "/connexion?signin_error=unavailable"), null);
    }
    if (!tokenSigner.isOidcForm()) {
      Log.errorf("Alias %s: central sign-in needs PEDALONS_AUTH_JWT_OIDC_FORM=true", host);
      return new Start(URI.create(origin.get() + "/connexion?signin_error=unavailable"), null);
    }
    String tsid = TsidUtils.toString(site.aliasId());
    String state = randomToken();
    String verifier = randomToken();
    String challenge = Pkce.challengeOf(verifier);
    String location =
        issuer
            + "/connexion/site?client_id="
            + enc(CLIENT_PREFIX + tsid)
            + "&state="
            + state
            + "&code_challenge="
            + challenge
            + "&code_challenge_method=S256&next="
            + enc(path)
            + modeParam(mode);
    return new Start(URI.create(location), CentralSignInCookie.format(tsid, state, verifier, path));
  }

  // ---- the main site's side: reading and issuing ----

  @Transactional
  @Public
  public CentralSignInRequestDto describe(
      @Nullable String clientId,
      @Nullable String state,
      @Nullable String codeChallenge,
      @Nullable String codeChallengeMethod) {
    Validated v = validate(clientId, state, codeChallenge, codeChallengeMethod);
    return new CentralSignInRequestDto(
        v.alias().getName(),
        v.alias().getHostname(),
        v.callback() + "?error=access_denied&state=" + enc(state == null ? "" : state));
  }

  /**
   * The member confirmed on the main site: mints the code. One pending code per member and alias:
   * the previous one is deleted first.
   */
  @Transactional
  @Logged
  public CentralSignInRedirectDto authorize(CentralSignInAuthorizeRequest request) {
    Long domainId = domainResolver.getDomainId();
    Validated v =
        validate(
            request.clientId(),
            request.state(),
            request.codeChallenge(),
            request.codeChallengeMethod());
    Long userId = pedalonsQueryContext.getUserId();
    User user =
        userRepository
            .findActiveByIdAndDomain(domainId, userId)
            .orElseThrow(() -> new BadRequestException(ErrorCode.TOKEN_INVALID));

    authorizationCodeRepository.deleteByUserAndClientId(userId, v.clientId());
    String code = generateSecureToken();
    authorizationCodeRepository.persist(
        new OAuthAuthorizationCode(
            hashToken(code),
            v.clientId(),
            v.callback(),
            request.codeChallenge(),
            domainId,
            user,
            Instant.now().plus(CODE_EXPIRY)));
    Log.infof(
        "Central sign-in code issued to user %s for alias %s",
        userId, TsidUtils.toString(v.alias().getId()));

    String issuer = Issuers.of(domainResolver.getDomain());
    return new CentralSignInRedirectDto(
        v.callback()
            + "?code="
            + enc(code)
            + "&state="
            + enc(request.state())
            + "&iss="
            + enc(issuer));
  }

  /** The checks common to reading and issuing, in this order; the first failure is a 400. */
  private Validated validate(
      @Nullable String clientId,
      @Nullable String state,
      @Nullable String codeChallenge,
      @Nullable String codeChallengeMethod) {
    Matcher m = clientId == null ? null : CLIENT_ID.matcher(clientId);
    if (m == null || !m.matches()) {
      throw invalid();
    }
    Long aliasId;
    try {
      aliasId = TsidUtils.toLong(m.group(1));
    } catch (IllegalArgumentException e) {
      throw invalid();
    }
    DomainAlias alias =
        domainAliasRepository
            .findActiveById(aliasId)
            .filter(a -> a.getDomain().getId().equals(domainResolver.getDomainId()))
            .orElseThrow(CentralSignInService::invalid);
    Optional<String> callback = AliasUrls.callback(alias.getHostname(), alias.getBaseUrl());
    if (callback.isEmpty()) {
      Log.errorf(
          "Alias %s: its base URL %s does not name its host, central sign-in unavailable",
          alias.getHostname(), alias.getBaseUrl());
      throw invalid();
    }
    if (state == null
        || !STATE_OR_CHALLENGE.matcher(state).matches()
        || codeChallenge == null
        || !STATE_OR_CHALLENGE.matcher(codeChallenge).matches()
        || !"S256".equals(codeChallengeMethod)) {
      throw invalid();
    }
    if (!tokenSigner.isOidcForm()) {
      Log.errorf(
          "Alias %s: central sign-in needs PEDALONS_AUTH_JWT_OIDC_FORM=true", alias.getHostname());
      throw invalid();
    }
    return new Validated(alias, clientId, callback.get());
  }

  private static BadRequestException invalid() {
    return new BadRequestException(ErrorCode.CENTRAL_SIGN_IN_INVALID);
  }

  // ---- callback ----

  /**
   * The alias's side of the return: exchanges the code against the binding cookie and opens the
   * alias's session. The checks run in the order of the design (docs/LEDGER_*.md API-269 §2.5): the
   * code is locked and deleted before any other check, so that it is spent whatever happens next.
   * Never throws for a refused code: the failure is a redirection to the sign-in page, and the
   * transaction commits the deletion.
   *
   * @param binding the value of the binding cookie, if the request carried one
   * @param currentRefreshToken the {@code refresh_token} cookie the request carried, if any
   */
  @Transactional
  @Public
  public Completion complete(
      @Nullable String code,
      @Nullable String state,
      @Nullable String iss,
      @Nullable String error,
      @Nullable String binding,
      @Nullable String currentRefreshToken,
      @Nullable String userAgent,
      String ipAddress) {
    ResolvedSite site = domainResolver.getResolvedSite();
    Domain domain = site.domain();

    // 0. Only an alias has a callback.
    if (!site.isAlias()) {
      Log.debugf("Central sign-in callback reached the main site, reason=not_alias");
      return new Completion(URI.create(Issuers.of(domain) + "/"), null);
    }
    Long aliasId = site.aliasId();
    String aliasTsid = TsidUtils.toString(aliasId);
    Long domainId = domain.getId();
    String origin =
        AliasUrls.origin(site.effectiveHost(), site.effectiveBaseUrl())
            .orElse("https://" + site.effectiveHost());
    CentralSignInCookie.Parsed cookie = CentralSignInCookie.parse(binding).orElse(null);
    String cookieNext = cookie == null ? "/" : cookie.next();

    // 1. « Annuler »: no session, the code (if any) untouched.
    if (error != null && !error.isEmpty()) {
      Log.infof("Central sign-in cancelled on alias %s", aliasTsid);
      boolean same = cookie != null && state != null && constantTimeEquals(cookie.state(), state);
      return new Completion(URI.create(origin + (same ? cookie.next() : "/")), null);
    }

    // 2. A code.
    if (code == null || code.isEmpty()) {
      return failure(origin, cookieNext, "no_code", "expired", domainId, ipAddress);
    }

    // 3. Locked and deleted before any other check.
    Burned burned =
        authorizationCodeRepository
            .findByCodeHashForUpdate(hashToken(code))
            .map(c -> {
              Burned b =
                  new Burned(
                      c.getDomainId(),
                      c.getClientId(),
                      c.getRedirectUri(),
                      c.getCodeChallenge(),
                      c.getExpiresAt(),
                      c.getUser().getId());
              authorizationCodeRepository.delete(c);
              return b;
            })
            .orElse(null);

    // 3b. A session of an alias needs the token's `sid`: none opens while the target form is off.
    // After step 3, so that the code presented is spent all the same (docs/LEDGER_*.md API-269).
    if (!tokenSigner.isOidcForm()) {
      return failure(origin, cookieNext, "oidc_form_off", "unavailable", domainId, ipAddress);
    }

    // 4. The binding cookie.
    if (cookie == null) {
      return failure(origin, cookieNext, "no_cookie", "expired", domainId, ipAddress);
    }
    // 5. The state.
    if (state == null || !constantTimeEquals(cookie.state(), state)) {
      return failure(origin, cookieNext, "state_mismatch", "expired", domainId, ipAddress);
    }
    // 6. The alias the cookie was set for.
    if (!cookie.aliasTsid().equals(aliasTsid)) {
      return failure(origin, cookieNext, "alias_mismatch", "failed", domainId, ipAddress);
    }
    // 7. The issuer.
    if (iss == null || !constantTimeEquals(iss, Issuers.of(domain))) {
      return failure(origin, cookieNext, "issuer_mismatch", "failed", domainId, ipAddress);
    }
    // 8. The code.
    if (burned == null) {
      return failure(origin, cookieNext, "unknown_code", "expired", domainId, ipAddress);
    }
    // 9. Not expired.
    if (!burned.expiresAt().isAfter(Instant.now())) {
      return failure(origin, cookieNext, "expired_code", "expired", domainId, ipAddress);
    }
    // 10. Of this domain.
    if (!burned.domainId().equals(domainId)) {
      return failure(origin, cookieNext, "domain_mismatch", "failed", domainId, ipAddress);
    }
    // 11. Of this alias's own client.
    if (!(CLIENT_PREFIX + aliasTsid).equals(burned.clientId())) {
      return failure(origin, cookieNext, "client_mismatch", "failed", domainId, ipAddress);
    }
    // 12. The one return URL of the alias, exactly.
    Optional<String> callback = AliasUrls.callback(site.effectiveHost(), site.effectiveBaseUrl());
    if (callback.isEmpty() || !callback.get().equals(burned.redirectUri())) {
      return failure(origin, cookieNext, "redirect_mismatch", "failed", domainId, ipAddress);
    }
    // 13. PKCE.
    String verifier = cookie.verifier();
    if (!Pkce.VERIFIER.matcher(verifier).matches()
        || !constantTimeEquals(Pkce.challengeOf(verifier), burned.codeChallenge())) {
      return failure(origin, cookieNext, "verifier_mismatch", "failed", domainId, ipAddress);
    }
    // 14. The member.
    User user = userRepository.findActiveByIdAndDomain(domainId, burned.userId()).orElse(null);
    if (user == null) {
      return failure(origin, cookieNext, "user_unavailable", "failed", domainId, ipAddress);
    }

    // The session this browser held on this alias is replaced: ended, or it would stay alive for
    // thirty days with nobody holding it. A session of another site is not touched.
    if (currentRefreshToken != null && !currentRefreshToken.isEmpty()) {
      authSessionRepository
          .findByRefreshTokenHash(hashToken(currentRefreshToken))
          .filter(AuthSession::isValid)
          .filter(s -> aliasId.equals(s.getAliasId()))
          .ifPresent(AuthSession::revoke);
    }
    var result = authService.createAuthResult(user, userAgent, ipAddress, aliasId);
    userRepository.recordLogin(user.getId());
    Log.infof("Central sign-in: session opened for user %s on alias %s", user.getId(), aliasTsid);
    return new Completion(URI.create(origin + cookie.next()), result.refreshToken());
  }

  private Completion failure(
      String origin, String next, String reason, String key, Long domainId, String ipAddress) {
    // Same format as AuthService.logFailedLogin (docs/LEDGER_*.md SEC-23): the dashboards count it.
    Log.warnf(
        "Login failed method=central reason=%s email=%s domain=%d ip=%s",
        reason, null, domainId, ipAddress);
    return new Completion(
        URI.create(origin + "/connexion?signin_error=" + key + "&next=" + enc(next)), null);
  }

  // ---- retours e-mailés ----

  /**
   * The return a sign-up or a password reset asked for, if it is usable: an active alias of this
   * domain whose base URL names its host. An invalid return is ignored, never an error: a
   * sign-up must not fail for an alias disabled meanwhile.
   */
  public @Nullable CentralReturn sanitizeReturn(@Nullable CentralReturnRequest request) {
    if (request == null) {
      return null;
    }
    ResolvedSite site = domainResolver.getResolvedSiteNullable();
    if (site == null || site.isAlias()) {
      return null;
    }
    return usableAlias(request.clientId(), site.domain().getId())
        .map(a -> new CentralReturn(a.getId(), SafeNextPath.orRoot(request.next())))
        .orElse(null);
  }

  /**
   * Where the e-mailed link's follower continues: the alias's {@code start}, rebuilt from the alias
   * as it is now. Empty when the token asked for no return or the alias is no longer usable.
   */
  public Optional<CentralContinuationDto> continuation(AuthToken token) {
    Long aliasId = token.getReturnAliasId();
    if (aliasId == null) {
      return Optional.empty();
    }
    String path = token.getReturnPath() == null ? "/" : SafeNextPath.orRoot(token.getReturnPath());
    return domainAliasRepository
        .findActiveById(aliasId)
        .filter(a -> a.getDomain().getId().equals(token.getDomainId()))
        .flatMap(a -> startOn(a, path, null));
  }

  /**
   * Where the page of a dead e-mailed link (expired, served, invalid) offers to start again: the
   * root of the team site its {@code site} hint names, in the given mode. Empty when the hint is
   * absent, malformed, of another domain, or names an alias no longer usable — never an error. The
   * path the request asked for is not kept: the hint never carries it (docs/LEDGER_*.md API-291).
   *
   * @param site the {@code site} parameter of the e-mailed link, {@code alias:<tsid>}
   * @param mode {@code register} or {@code forgot} to land on that form; anything else is dropped
   */
  @Transactional
  @Public
  public Optional<CentralContinuationDto> restart(@Nullable String site, @Nullable String mode) {
    ResolvedSite resolved = domainResolver.getResolvedSiteNullable();
    if (site == null || resolved == null || resolved.isAlias()) {
      return Optional.empty();
    }
    return usableAlias(site, resolved.domain().getId()).flatMap(a -> startOn(a, "/", mode));
  }

  /**
   * An active alias of this domain, named by its client id, whose base URL names its host: the one
   * rule for « a team site to go back to », whether asked by a request or named by a link.
   */
  private Optional<DomainAlias> usableAlias(@Nullable String clientId, Long domainId) {
    Matcher m = clientId == null ? null : CLIENT_ID.matcher(clientId);
    if (m == null || !m.matches()) {
      return Optional.empty();
    }
    Long aliasId;
    try {
      aliasId = TsidUtils.toLong(m.group(1));
    } catch (IllegalArgumentException e) {
      return Optional.empty();
    }
    return domainAliasRepository
        .findActiveById(aliasId)
        .filter(a -> a.getDomain().getId().equals(domainId))
        .filter(a -> AliasUrls.origin(a.getHostname(), a.getBaseUrl()).isPresent());
  }

  /** The alias's {@code start}, rebuilt from the alias as it is now. */
  private static Optional<CentralContinuationDto> startOn(
      DomainAlias alias, String path, @Nullable String mode) {
    return AliasUrls.origin(alias.getHostname(), alias.getBaseUrl())
        .map(origin ->
            new CentralContinuationDto(
                alias.getName(),
                origin + "/api/auth/central/start?next=" + enc(path) + modeParam(mode)));
  }

  private static String modeParam(@Nullable String mode) {
    return mode != null && MODES.contains(mode) ? "&mode=" + mode : "";
  }

  private static String randomToken() {
    byte[] bytes = new byte[32];
    RANDOM.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  private static String enc(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8);
  }
}
