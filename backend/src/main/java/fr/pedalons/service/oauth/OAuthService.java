package fr.pedalons.service.oauth;

import static fr.pedalons.common.TokenUtils.constantTimeEquals;
import static fr.pedalons.common.TokenUtils.generateSecureToken;
import static fr.pedalons.common.TokenUtils.hashToken;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.oauth.OAuthAuthorizationRequestDto;
import fr.pedalons.dto.oauth.OAuthAuthorizeRequest;
import fr.pedalons.dto.oauth.OAuthAuthorizeResponse;
import fr.pedalons.dto.oauth.OAuthTokenResponse;
import fr.pedalons.enums.OAuthRedirectKind;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.RefreshTokenRotation;
import fr.pedalons.service.device.DeviceJwtService;
import fr.pedalons.service.security.AccessTokenVerifier;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.security.annotation.Public;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * The OAuth 2.0 authorization code flow (RFC 6749 §4.1) with PKCE (RFC 7636) that lets an external
 * application call the API for a member — docs/LEDGER_*.md API-199.
 *
 * <ol>
 *   <li>The application sends the browser to the site's {@code /oauth/authorize} with {@code
 *       client_id}, {@code redirect_uri}, {@code state} and a PKCE {@code code_challenge}
 *   <li>The member signs in if needed, reads who asks and where the code goes, presses « Autoriser »
 *   <li>The site calls {@link #authorize} and sends the browser to the returned URL
 *   <li>The application exchanges the code with its {@code code_verifier} ({@link #exchangeCode}),
 *       then keeps its access alive with the refresh token ({@link #refresh})
 * </ol>
 *
 * <p>Applications are registered (docs/LEDGER_*.md API-201): a member declares one in the profile and
 * gets its generated {@code client_id}; {@code redirect_uri} is compared exactly with the addresses
 * declared ({@link OAuthRedirectUris}). Anything else is refused on the spot — {@link #describe}
 * and {@link #authorize} answer an error the consent screen shows in place, and never redirect to an
 * address that is not registered. There is still no client secret: PKCE is mandatory, so a code that
 * reaches the wrong hands is worth nothing without the verifier that never left the application, and
 * the consent screen shows the registered name, flagged as not vetted. There are no scopes that
 * filter anything: the tokens give what the member's own session gives.
 *
 * <p>Lock order, everywhere: the client first ({@code SELECT … FOR SHARE}), then the code or the
 * session. {@link OAuthClientDeletion} deletes the client, then ends its accesses and codes; a write
 * that took a code before the client would deadlock with it.
 *
 * <p>The access it opens is a session like a paired device's ({@link AuthSession#getDeviceClient}
 * = {@code oauth:<client_id>}): listed with the devices in the profile, revoked from there, and
 * refused at once afterwards by {@code DeviceSessionFilter}.
 */
@ApplicationScoped
public class OAuthService {

  private static final Logger LOG = Logger.getLogger(OAuthService.class);

  /** RFC 6749 §4.1.2 recommends ten minutes at most; the exchange follows the redirection. */
  private static final Duration CODE_EXPIRY = Duration.ofMinutes(5);

  /**
   * Control and format characters (line breaks, bidi overrides, zero-width): what the member reads
   * on the consent screen must be what was sent, and a name ends up in the logs.
   */
  private static final Pattern INVISIBLE = Pattern.compile("[\\p{Cc}\\p{Cf}]");

  private static final int MAX_CLIENT_ID_LENGTH = 40;
  private static final int MAX_PARAM_LENGTH = 500;

  /** RFC 7636 §4.2: BASE64URL of a SHA-256 digest, 43 characters. */
  private static final Pattern CODE_CHALLENGE = Pattern.compile("^[A-Za-z0-9_-]{43}$");

  /** RFC 7636 §4.1: 43 to 128 unreserved characters. */
  private static final Pattern CODE_VERIFIER = Pattern.compile("^[A-Za-z0-9._~-]{43,128}$");

  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;
  @Inject OAuthClientRepository oauthClientRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject UserRepository userRepository;
  @Inject DeviceJwtService deviceJwtService;
  @Inject RefreshTokenRotation refreshTokenRotation;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext pedalonsQueryContext;
  @Inject IdTokenService idTokenService;
  @Inject AccessTokenVerifier accessTokenVerifier;

  /**
   * The parameters of an authorization request as the application put them on {@code
   * /oauth/authorize}; {@code null} for what was not sent.
   */
  public record AuthorizationParams(
      @Nullable String responseType,
      @Nullable String clientId,
      @Nullable String redirectUri,
      @Nullable String codeChallenge,
      @Nullable String codeChallengeMethod,
      @Nullable String state,
      @Nullable String scope,
      @Nullable String nonce,
      @Nullable String responseMode) {}

  private record Validated(
      OAuthClient client,
      String redirectUri,
      OAuthRedirectKind kind,
      @Nullable String granted,
      @Nullable String state) {}

  /**
   * Reads an authorization request before anything is shown (docs/LEDGER_*.md API-201): validates it
   * exactly as {@link #authorize} will, and says what to show and where a refusal goes. Changes
   * nothing. An unknown client or an unregistered redirect_uri is an error, never a redirection.
   */
  @Logged
  public OAuthAuthorizationRequestDto describe(AuthorizationParams params) {
    Validated v = validate(params, false);
    List<String> scopes = v.granted() == null ? List.of() : List.of(v.granted().split(" "));
    return new OAuthAuthorizationRequestDto(
        v.client().getClientId(),
        v.client().getName(),
        v.redirectUri(),
        v.kind(),
        scopes,
        withError(
            v.redirectUri(), "access_denied", v.state(), Issuers.of(domainResolver.getDomain())));
  }

  /**
   * The signed-in member approved the request: mints the code and builds where the browser goes.
   * The member, on the site: the resource is {@link
   * fr.pedalons.service.security.annotation.MemberSessionOnly}, or an application approving the next
   * would make a consent given once renew itself without anyone pressing anything.
   *
   * <p>A client that is not declared, or a redirect_uri that is not one of its own, is refused
   * (docs/LEDGER_*.md API-201). The client is read with a shared lock, so that deleting it waits for
   * this write, or this write finds it gone.
   */
  @Transactional
  @Logged
  public OAuthAuthorizeResponse authorize(OAuthAuthorizeRequest request) {
    Long domainId = domainResolver.getDomainId();
    Long userId = pedalonsQueryContext.getUserId();
    Validated v =
        validate(
            new AuthorizationParams(
                "code",
                request.clientId(),
                request.redirectUri(),
                request.codeChallenge(),
                request.codeChallengeMethod(),
                request.state(),
                request.scope(),
                request.nonce(),
                null),
            true);
    String clientId = v.client().getClientId();
    String redirectUri = v.redirectUri();
    String granted = v.granted();

    User user =
        userRepository
            .findActiveByIdAndDomain(domainId, userId)
            .orElseThrow(() -> new BadRequestException(ErrorCode.TOKEN_INVALID));

    String code = generateSecureToken();
    OAuthAuthorizationCode authorizationCode =
        new OAuthAuthorizationCode(
            hashToken(code),
            clientId,
            redirectUri,
            request.codeChallenge(),
            domainId,
            user,
            Instant.now().plus(CODE_EXPIRY));
    if (OAuthScopes.hasOpenId(granted)) {
      authorizationCode.setScope(granted);
      authorizationCode.setNonce(request.nonce());
    }
    authorizationCodeRepository.persist(authorizationCode);

    LOG.infov("OAuth authorization granted by user {0} to client={1}", userId, clientId);

    return new OAuthAuthorizeResponse(
        withCode(redirectUri, code, request.state(), Issuers.of(domainResolver.getDomain())));
  }

  /**
   * The checks common to reading and approving a request, in this order: the general form of the
   * parameters, the client (of this domain), the redirect_uri among its own, then the rest. An
   * unknown client with a wrong challenge is an unknown client.
   *
   * @param lock read the client with a shared lock ({@code FOR SHARE}), for a write that cites it
   */
  private Validated validate(AuthorizationParams p, boolean lock) {
    String responseType = p.responseType();
    String clientId = p.clientId() == null ? "" : p.clientId().trim();
    String redirectUri = p.redirectUri() == null ? "" : p.redirectUri().trim();
    if (!"code".equals(responseType)
        || clientId.isEmpty()
        || clientId.length() > MAX_CLIENT_ID_LENGTH
        || INVISIBLE.matcher(clientId).find()
        || redirectUri.isEmpty()
        || redirectUri.length() > OAuthRedirectUris.MAX_LENGTH
        || !OAuthRedirectUris.isUsable(redirectUri)) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    Long domainId = domainResolver.getDomainId();
    Optional<OAuthClient> found =
        lock
            ? oauthClientRepository.findByClientIdForShare(domainId, clientId)
            : oauthClientRepository.findByClientId(domainId, clientId);
    OAuthClient client =
        found.orElseThrow(() -> new BadRequestException(ErrorCode.OAUTH_CLIENT_UNKNOWN));
    OAuthRedirectKind kind =
        OAuthRedirectUris.match(client.getRedirectUris(), redirectUri)
            .orElseThrow(
                () -> new BadRequestException(ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED));

    String challenge = p.codeChallenge();
    String state = p.state();
    String scope = p.scope();
    String nonce = p.nonce();
    if (challenge == null
        || !CODE_CHALLENGE.matcher(challenge).matches()
        || !"S256".equals(p.codeChallengeMethod())
        || (p.responseMode() != null && !"query".equals(p.responseMode()))
        || (state != null && state.length() > MAX_PARAM_LENGTH)
        || (scope != null && (scope.length() > MAX_PARAM_LENGTH || INVISIBLE.matcher(scope).find()))
        || (nonce != null
            && (nonce.length() > MAX_PARAM_LENGTH || INVISIBLE.matcher(nonce).find()))) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    return new Validated(client, redirectUri, kind, OAuthScopes.grant(scope), state);
  }

  /**
   * Exchanges an authorization code for tokens. Empty for anything that is not this application's
   * live code — unknown, expired, another site's, another {@code client_id} or {@code
   * redirect_uri}, a wrong verifier: the caller answers {@code invalid_grant} to all of them alike.
   * A code that is found is deleted whatever follows, so one failed attempt burns it.
   */
  @Transactional
  @Public
  public Optional<OAuthTokenResponse> exchangeCode(
      String code, String clientId, String redirectUri, String codeVerifier) {
    // The client first (lock order, class javadoc): the one of the request, then the code.
    Optional<OAuthClient> client =
        oauthClientRepository.findByClientIdForShare(domainResolver.getDomainId(), clientId.trim());
    Optional<OAuthAuthorizationCode> found =
        authorizationCodeRepository.findByCodeHashForUpdate(hashToken(code));
    if (found.isEmpty()) {
      return Optional.empty();
    }
    OAuthAuthorizationCode authorizationCode = found.get();
    authorizationCodeRepository.delete(authorizationCode);

    User user = authorizationCode.getUser();
    if (client.isEmpty()
        || OAuthRedirectUris.match(
                client.get().getRedirectUris(), authorizationCode.getRedirectUri())
            .isEmpty()
        || !authorizationCode.isValid()
        || !authorizationCode.getDomainId().equals(domainResolver.getDomainId())
        || !authorizationCode.getClientId().equals(clientId.trim())
        || !authorizationCode.getRedirectUri().equals(redirectUri.trim())
        || !CODE_VERIFIER.matcher(codeVerifier).matches()
        || !constantTimeEquals(challengeOf(codeVerifier), authorizationCode.getCodeChallenge())
        || user.isDeleted()) {
      return Optional.empty();
    }

    String sessionClient = AuthSession.OAUTH_CLIENT_PREFIX + authorizationCode.getClientId();
    String refreshToken = generateSecureToken();
    AuthSession session =
        new AuthSession(
            user,
            hashToken(refreshToken),
            Instant.now().plus(Duration.ofDays(deviceJwtService.getRefreshTokenExpiryDays())));
    session.setUserAgent(authorizationCode.getClientId() + " (OAuth)");
    session.setIpAddress("oauth");
    session.setDeviceClient(sessionClient);
    authSessionRepository.persist(session);
    userRepository.recordLogin(user.getId());

    LOG.infov(
        "OAuth session opened for user {0}, client={1}",
        user.getId(), authorizationCode.getClientId());

    // After the persist: the access token names the session, which revoking it ends at once.
    String accessToken = deviceJwtService.generateAccessToken(user, session);
    String scope = authorizationCode.getScope();
    String idToken =
        OAuthScopes.hasOpenId(scope)
            ? idTokenService.issue(
                user, authorizationCode.getClientId(), authorizationCode.getNonce(), accessToken)
            : null;
    return Optional.of(
        new OAuthTokenResponse(
            accessToken,
            "Bearer",
            deviceJwtService.getAccessTokenExpirySeconds(),
            refreshToken,
            idToken,
            scope));
  }

  /**
   * Renews the access of a session this flow opened. Empty for anything else: an unknown token, a
   * session revoked or expired, another site's, or one of the site, the app or a device — those
   * refresh where they were opened — or a {@code client_id} that is not the session's, or whose
   * application was deleted. A wrong {@code client_id} rotates nothing: the session stays
   * refreshable with the right one.
   */
  @Transactional
  @Public
  public Optional<OAuthTokenResponse> refresh(String refreshToken, String clientId) {
    Long domainId = domainResolver.getDomainId();
    String presentedClient = clientId.trim();
    // The client first (lock order, class javadoc), before the session is read or rotated.
    if (oauthClientRepository.findByClientIdForShare(domainId, presentedClient).isEmpty()) {
      return Optional.empty();
    }
    RefreshTokenRotation.Refresh refresh;
    try {
      // The check runs before anything is written, and never leaves this method: the transaction
      // has nothing to roll back.
      refresh =
          refreshTokenRotation.refresh(
              refreshToken,
              session -> {
                if (!isRefreshable(session, domainId)
                    || !(AuthSession.OAUTH_CLIENT_PREFIX + presentedClient)
                        .equals(session.getDeviceClient())) {
                  throw new NotRefreshable();
                }
              });
    } catch (NotRefreshable e) {
      return Optional.empty();
    }
    if (refresh.outcome() == RefreshTokenRotation.Outcome.UNKNOWN) {
      return Optional.empty();
    }
    AuthSession session = Objects.requireNonNull(refresh.session());
    return Optional.of(
        tokenResponse(
            deviceJwtService.generateAccessToken(session.getUser(), session), refresh.nextToken()));
  }

  /**
   * RFC 7009: ends the access of an application from its refresh token (current or previous one) or
   * its access token. Silent about everything else — an unknown, malformed or expired token, one of
   * another site or another {@code client_id}, a session of the site, the app or a device — so the
   * answer tells nothing about the token. Only an application's session ({@code oauth:<id>}) is
   * ever revoked here.
   */
  @Transactional
  @Public
  public void revoke(String token, @Nullable String clientId) {
    String presented = token.trim();
    Optional<AuthSession> found;
    if (presented.indexOf('.') >= 0) {
      // A refresh token is base64url and never holds a dot: this is an access token (a JWT).
      found =
          accessTokenVerifier
              .tryVerify(presented)
              .flatMap(t -> Optional.ofNullable(t.sessionId()))
              .flatMap(authSessionRepository::findByIdOptional);
    } else {
      String hash = hashToken(presented);
      found =
          authSessionRepository
              .findByRefreshTokenHash(hash)
              .or(() -> authSessionRepository.findByPreviousRefreshTokenHash(hash));
    }
    if (found.isEmpty()) {
      return;
    }
    AuthSession session = found.get();
    String sessionClient = session.getDeviceClient();
    if (!session.isOAuthApplication()
        || sessionClient == null
        || !session.getUser().getDomain().getId().equals(domainResolver.getDomainId())
        || (clientId != null
            && !sessionClient.equals(AuthSession.OAUTH_CLIENT_PREFIX + clientId.trim()))) {
      return;
    }
    session.revoke();
    LOG.infov(
        "OAuth access revoked by the application for user {0}, client={1}",
        session.getUser().getId(), sessionClient);
  }

  private static boolean isRefreshable(AuthSession session, Long domainId) {
    User user = session.getUser();
    return session.isValid()
        && session.isOAuthApplication()
        && !user.isDeleted()
        && user.getDomain().getId().equals(domainId);
  }

  private OAuthTokenResponse tokenResponse(String accessToken, @Nullable String refreshToken) {
    return new OAuthTokenResponse(
        accessToken,
        "Bearer",
        deviceJwtService.getAccessTokenExpirySeconds(),
        refreshToken,
        null,
        null);
  }

  /** Appended as text: a deep link is not always a URL a builder would take apart and rebuild. */
  private static String withCode(
      String redirectUri, String code, @Nullable String state, String issuer) {
    StringBuilder url = new StringBuilder(redirectUri);
    url.append(redirectUri.contains("?") ? '&' : '?').append("code=").append(encode(code));
    if (state != null) {
      url.append("&state=").append(encode(state));
    }
    // RFC 9207: the application checks the code came from the server it asked.
    url.append("&iss=").append(encode(issuer));
    return url.toString();
  }

  /** The refusal: the member said no (RFC 6749 §4.1.2.1), with the state and, RFC 9207, the issuer. */
  private static String withError(
      String redirectUri, String error, @Nullable String state, String issuer) {
    StringBuilder url = new StringBuilder(redirectUri);
    url.append(redirectUri.contains("?") ? '&' : '?').append("error=").append(encode(error));
    if (state != null) {
      url.append("&state=").append(encode(state));
    }
    url.append("&iss=").append(encode(issuer));
    return url.toString();
  }

  private static String encode(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8);
  }

  /** {@code BASE64URL(SHA-256(ASCII(code_verifier)))}, RFC 7636 §4.2. */
  private static String challengeOf(String codeVerifier) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest(codeVerifier.getBytes(StandardCharsets.US_ASCII));
      return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 not available", e);
    }
  }

  private static final class NotRefreshable extends RuntimeException {
    private static final long serialVersionUID = 1L;
  }
}
