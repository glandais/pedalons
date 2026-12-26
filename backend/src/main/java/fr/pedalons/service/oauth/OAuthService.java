package fr.pedalons.service.oauth;

import static fr.pedalons.common.TokenUtils.constantTimeEquals;
import static fr.pedalons.common.TokenUtils.generateSecureToken;
import static fr.pedalons.common.TokenUtils.hashToken;

import fr.pedalons.common.Pkce;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.auth.OAuthConsent;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.oauth.OAuthAuthorizationRequestDto;
import fr.pedalons.dto.oauth.OAuthAuthorizeRequest;
import fr.pedalons.dto.oauth.OAuthAuthorizeResponse;
import fr.pedalons.dto.oauth.OAuthReauthenticationRequest;
import fr.pedalons.dto.oauth.OAuthReauthenticationResponse;
import fr.pedalons.dto.oauth.OAuthTokenResponse;
import fr.pedalons.enums.OAuthAuthorizeDecision;
import fr.pedalons.enums.OAuthClientKind;
import fr.pedalons.enums.OAuthRedirectKind;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.LiveSession;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.RefreshTokenRotation;
import fr.pedalons.service.device.DeviceJwtService;
import fr.pedalons.service.security.AccessTokenVerifier;
import fr.pedalons.service.security.CallerSession;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.security.annotation.Public;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.NotAuthorizedException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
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
 * the consent screen shows the registered name, flagged as not vetted.
 *
 * <p>Scopes (docs/LEDGER_*.md API-270): {@code scope} is required, read and closed under the ladder
 * by {@link OAuthScopes}, shown on the consent screen, stored on the code, then on the session the
 * exchange opens, where {@code DelegatedScopeFilter} reads it on every request. What the member
 * accepted is remembered per application ({@code oauth_consents}); {@link #describe} says whether
 * the screen must come back, and {@link #authorize} with {@code remembered} approves without it
 * after checking the same facts again.
 *
 * <p>Signing in again (docs/LEDGER_*.md API-275): {@code prompt=login} and {@code max_age} are served
 * by one rule, {@link #signedInForTheRequest}, applied when the request is read and again when it is
 * approved. A sign-in made for the request is proven by a ticket ({@link
 * OAuthReauthenticationTickets}, {@link #reauthentication}) taken before it. A request sent as it is
 * does not succeed without that sign-in; a person who edits it cannot be detected, so the
 * application checks {@code auth_time} in the id_token.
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

  private static final int MAX_CLIENT_ID_LENGTH = ClientMetadataDocuments.MAX_CLIENT_ID_LENGTH;
  private static final int MAX_PARAM_LENGTH = 500;
  private static final int MAX_RESOURCE_LENGTH = 300;

  private static final Pattern MAX_AGE = Pattern.compile("[0-9]{1,10}");
  private static final Set<String> PROMPTS = Set.of("none", "login", "consent");

  /** RFC 7636 §4.2: BASE64URL of a SHA-256 digest, 43 characters. */
  private static final Pattern CODE_CHALLENGE = Pattern.compile("^[A-Za-z0-9_-]{43}$");

  /** RFC 7636 §4.1: 43 to 128 unreserved characters. */
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;

  @Inject OAuthClientResolver oauthClientResolver;
  @Inject OAuthConsentRepository oauthConsentRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject UserRepository userRepository;
  @Inject DeviceJwtService deviceJwtService;
  @Inject RefreshTokenRotation refreshTokenRotation;
  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext pedalonsQueryContext;
  @Inject IdTokenService idTokenService;
  @Inject AccessTokenVerifier accessTokenVerifier;
  @Inject OAuthResources oauthResources;
  @Inject ClientMetadataDocuments clientMetadataDocuments;
  @Inject CallerSession callerSession;
  @Inject OAuthReauthenticationTickets reauthenticationTickets;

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
      @Nullable String responseMode,
      @Nullable String prompt,
      @Nullable String maxAge,
      List<String> resources,
      @Nullable String reauthentication) {

    /** What a re-authentication ticket is bound to; {@code resources} holds one value at most. */
    private OAuthReauthenticationTickets.Request ticketRequest() {
      return new OAuthReauthenticationTickets.Request(
          clientId,
          redirectUri,
          codeChallenge,
          state,
          scope,
          nonce,
          resources.isEmpty() ? null : resources.get(0));
    }
  }

  /** A request that passed the general checks; {@code granted} is the closed set of scopes. */
  private record Validated(
      OAuthClientResolver.ResolvedClient client,
      String redirectUri,
      OAuthRedirectKind kind,
      EnumSet<OAuthScope> granted,
      @Nullable String state,
      @Nullable String resource) {}

  /** The refresh asked for a scope the session does not hold: {@code invalid_scope}. */
  public static final class InvalidScopeException extends RuntimeException {
    private static final long serialVersionUID = 1L;
  }

  /**
   * The {@code resource} of the exchange or the refresh is not the one of the code or the session
   * (RFC 8707): {@code invalid_target}. Thrown before anything is written, but after the code has
   * been burnt at the exchange.
   */
  public static final class InvalidTargetException extends RuntimeException {
    private static final long serialVersionUID = 1L;
  }

  /**
   * Reads an authorization request before anything is shown (docs/LEDGER_*.md API-201, API-270):
   * validates it exactly as {@link #authorize} will, and says what to show — the scopes, which of
   * them are new to the member — and what to do ({@link OAuthAuthorizeDecision}). Changes nothing.
   * An unknown client or an unregistered redirect_uri is an error, never a redirection.
   *
   * <p>{@code @Public}, not {@code @Logged}: {@code @Logged} refuses a caller with no account, and
   * {@code prompt=none} is answered to one. Without a signed-in member the answer is a 401, except for {@code prompt=none}: the request
   * is validated in full, then the member is only offered a card back to the application (never an
   * automatic redirect: any member declares an application, an automatic one would make the site an
   * open redirector).
   *
   * <p>A member whose sign-in is not the one asked for ({@code prompt=login}, {@code max_age}) is
   * answered once everything else about the request has passed: {@code login_required} with {@code
   * prompt=none}, else the error {@code OAUTH_REAUTHENTICATION_REQUIRED}. An error and not a new
   * decision: the installed apps take an unknown decision for {@code ASK}, and would approve without
   * the sign-in (docs/LEDGER_*.md API-275).
   */
  @Public
  public OAuthAuthorizationRequestDto describe(AuthorizationParams params) {
    Long userId = pedalonsQueryContext.getUserIdNullable();
    String promptParam = params.prompt() == null ? null : params.prompt().strip();
    if (userId == null && !"none".equals(promptParam)) {
      throw new NotAuthorizedException("Bearer");
    }
    // A client described by a document is read for a signed-in member alone, prompt=none included:
    // nothing is fetched on behalf of an anonymous request (docs/LEDGER_*.md API-306).
    if (userId == null
        && params.clientId() != null
        && ClientMetadataDocuments.looksLikeDocument(params.clientId().trim())) {
      throw new NotAuthorizedException("Bearer");
    }
    Validated v = validate(params, false);
    SignInDemand demand = readDemand(params.prompt(), params.maxAge());
    // Last, so that an impossible request is refused before anyone types a password for it.
    boolean fresh =
        userId == null
            || signedInForTheRequest(demand, params.ticketRequest(), params.reauthentication());
    if (!fresh && !demand.none()) {
      throw new BadRequestException(ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED);
    }
    EnumSet<OAuthScope> requested = v.granted();
    String issuer = Issuers.of(domainResolver.getDomain());

    Set<OAuthScope> accepted = Set.of();
    // What was accepted on a screen that promised to remember: a consent given for a loopback or
    // private-scheme address, asked again every time, never lets a code out without a screen.
    Set<OAuthScope> silent = Set.of();
    boolean agreed = false;
    if (userId != null && v.client().isRegistered()) {
      Optional<OAuthConsent> consent =
          oauthConsentRepository.find(userId, v.client().registeredId());
      if (consent.isPresent()) {
        agreed = true;
        accepted = OAuthScopes.parseStored(String.join(" ", consent.get().getScopes()));
        silent = OAuthScopes.parseStored(String.join(" ", consent.get().getSilentScopes()));
      }
    } else if (userId != null) {
      // A client that is in no table has no remembered consent (docs/LEDGER_*.md API-307): the
      // screen comes back every time. What « new » means is read from the member's live accesses.
      Set<OAuthScope> held = EnumSet.noneOf(OAuthScope.class);
      for (String stored :
          authSessionRepository.liveScopesOf(
              userId, AuthSession.OAUTH_CLIENT_PREFIX + v.client().clientId())) {
        held.addAll(OAuthScopes.parseStored(stored));
      }
      accepted = held;
    }
    boolean covered = agreed && silent.containsAll(requested);
    EnumSet<OAuthScope> newScopes = EnumSet.copyOf(requested);
    newScopes.removeAll(accepted);
    boolean plainHttps = v.kind() == OAuthRedirectKind.HTTPS;

    OAuthAuthorizeDecision decision;
    String errorRedirectUri = null;
    if (userId == null) {
      decision = OAuthAuthorizeDecision.OFFER_RETURN;
      errorRedirectUri = withError(v.redirectUri(), "login_required", v.state(), issuer);
    } else if (!fresh) {
      // prompt=none alone reaches here: no screen may be shown.
      errorRedirectUri = withError(v.redirectUri(), "login_required", v.state(), issuer);
      decision = agreed ? OAuthAuthorizeDecision.RETURN_ERROR : OAuthAuthorizeDecision.OFFER_RETURN;
    } else if (demand.consent()) {
      decision = OAuthAuthorizeDecision.ASK;
    } else if (demand.none()) {
      errorRedirectUri = withError(v.redirectUri(), "consent_required", v.state(), issuer);
      if (!agreed) {
        decision = OAuthAuthorizeDecision.OFFER_RETURN;
      } else if (plainHttps && covered) {
        decision = OAuthAuthorizeDecision.ISSUE;
      } else {
        decision = OAuthAuthorizeDecision.RETURN_ERROR;
      }
    } else {
      decision = plainHttps && covered ? OAuthAuthorizeDecision.ISSUE : OAuthAuthorizeDecision.ASK;
    }
    return new OAuthAuthorizationRequestDto(
        v.client().clientId(),
        v.client().name(),
        v.redirectUri(),
        v.kind(),
        ordered(requested),
        withError(v.redirectUri(), "access_denied", v.state(), issuer),
        ordered(newScopes),
        decision,
        errorRedirectUri,
        v.client().kind(),
        v.client().isRegistered() && plainHttps,
        v.client().documentHost(),
        OAuthRedirectUris.redirectHostOf(v.redirectUri()));
  }

  /**
   * What {@code prompt} and {@code max_age} ask for; {@code maxAge} is in seconds, null when not
   * sent.
   */
  private record SignInDemand(
      boolean none, boolean consent, boolean login, @Nullable Long maxAge) {}

  /**
   * Reads {@code prompt} and {@code max_age}: {@code none} alone, or any of {@code login} and {@code
   * consent}; {@code none} with another value is malformed (OIDC Core §3.1.2.1), as is a {@code
   * max_age} that is not one to ten digits. Any other prompt ({@code select_account}, {@code
   * create}) is refused in place: ignoring it would make the application believe it was honoured.
   */
  private static SignInDemand readDemand(@Nullable String prompt, @Nullable String sentMaxAge) {
    // Sent without a value is omitted (RFC 6749 §3.1); the GET already reads it as null.
    String maxAge = sentMaxAge == null || sentMaxAge.isEmpty() ? null : sentMaxAge;
    if (prompt != null
        && (prompt.length() > MAX_PARAM_LENGTH || INVISIBLE.matcher(prompt).find())) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    if (maxAge != null && !MAX_AGE.matcher(maxAge).matches()) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    List<String> values =
        prompt == null || prompt.isBlank() ? List.of() : List.of(prompt.strip().split(" +"));
    if (values.size() > 1 && values.contains("none")) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    if (!PROMPTS.containsAll(values)) {
      throw new BadRequestException(ErrorCode.OAUTH_REQUEST_UNSUPPORTED);
    }
    return new SignInDemand(
        values.contains("none"),
        values.contains("consent"),
        values.contains("login"),
        maxAge == null ? null : Long.valueOf(maxAge));
  }

  /**
   * Whether the signed-in member's sign-in is the one the request asks for, the only place that
   * decides (docs/LEDGER_*.md API-275):
   *
   * <ul>
   *   <li>{@code prompt=login}: a live ticket of this request, and a sign-in strictly after it;
   *   <li>{@code max_age=N} without it: a sign-in N seconds old at most, or the line above ({@code
   *       max_age=0} only passes that way, as {@code prompt=login} does);
   *   <li>neither: nothing to prove.
   * </ul>
   *
   * An unknown sign-in time satisfies neither.
   */
  private boolean signedInForTheRequest(
      SignInDemand demand, OAuthReauthenticationTickets.Request request, @Nullable String ticket) {
    Long maxAge = demand.maxAge();
    if (!demand.login() && maxAge == null) {
      return true;
    }
    Instant signedInAt = callerSession.live().map(LiveSession::signInTime).orElse(null);
    if (signedInAt == null) {
      return false;
    }
    if (!demand.login()
        && maxAge != null
        && maxAge > 0
        && Duration.between(signedInAt, Instant.now()).compareTo(Duration.ofSeconds(maxAge)) <= 0) {
      return true;
    }
    // Truncated to the ticket's precision: a sign-in of the same millisecond never passes.
    return reauthenticationTickets
        .verify(domainResolver.getDomain(), request, ticket)
        .map(requestedAt -> signedInAt.truncatedTo(ChronoUnit.MILLIS).isAfter(requestedAt))
        .orElse(false);
  }

  /**
   * The ticket an authorization request asking for a new sign-in takes before that sign-in
   * (docs/LEDGER_*.md API-275). Open without a session, so that a person who is not signed in signs
   * in once. It reads neither the client nor a metadata document and says nothing of them: it checks
   * the form of the parameters and signs.
   */
  @Public
  public OAuthReauthenticationResponse reauthentication(OAuthReauthenticationRequest request) {
    String clientId = request.clientId().trim();
    String redirectUri = request.redirectUri().trim();
    String state = request.state();
    String scope = request.scope();
    String nonce = request.nonce();
    String resource = request.resource();
    if (clientId.isEmpty()
        || clientId.length() > MAX_CLIENT_ID_LENGTH
        || INVISIBLE.matcher(clientId).find()
        || redirectUri.isEmpty()
        || redirectUri.length() > OAuthRedirectUris.MAX_LENGTH
        || !OAuthRedirectUris.isUsable(redirectUri)
        || !CODE_CHALLENGE.matcher(request.codeChallenge()).matches()
        || (state != null && state.length() > MAX_PARAM_LENGTH)
        || (scope != null && scope.length() > MAX_PARAM_LENGTH)
        || (nonce != null && (nonce.length() > MAX_PARAM_LENGTH || INVISIBLE.matcher(nonce).find()))
        || (resource != null && resource.length() > MAX_RESOURCE_LENGTH)) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    String ticket =
        reauthenticationTickets.issue(
            domainResolver.getDomain(),
            new OAuthReauthenticationTickets.Request(
                clientId, redirectUri, request.codeChallenge(), state, scope, nonce, resource),
            Instant.now());
    return new OAuthReauthenticationResponse(ticket, OAuthReauthenticationTickets.TTL.toSeconds());
  }

  private static List<OAuthScope> ordered(Set<OAuthScope> scopes) {
    return Arrays.stream(OAuthScope.values()).filter(scopes::contains).toList();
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
   *
   * <p>{@code prompt} and {@code max_age} are checked again here, {@code remembered} included, before
   * anything is written: the reading alone would be bypassed by a direct call (docs/LEDGER_*.md
   * API-275).
   */
  @Transactional
  @Logged
  public OAuthAuthorizeResponse authorize(OAuthAuthorizeRequest request) {
    Long domainId = domainResolver.getDomainId();
    Long userId = pedalonsQueryContext.getUserId();
    boolean remembered = Boolean.TRUE.equals(request.remembered());
    AuthorizationParams params =
        new AuthorizationParams(
            "code",
            request.clientId(),
            request.redirectUri(),
            request.codeChallenge(),
            request.codeChallengeMethod(),
            request.state(),
            request.scope(),
            request.nonce(),
            null,
            request.prompt(),
            request.maxAge(),
            request.resource() == null ? List.of() : List.of(request.resource()),
            request.reauthentication());
    Validated v = validate(params, true);
    SignInDemand demand = readDemand(params.prompt(), params.maxAge());
    String clientId = v.client().clientId();
    String redirectUri = v.redirectUri();
    EnumSet<OAuthScope> granted = v.granted();

    User user =
        userRepository
            .findActiveByIdAndDomain(domainId, userId)
            .orElseThrow(() -> new BadRequestException(ErrorCode.TOKEN_INVALID));

    if (!signedInForTheRequest(demand, params.ticketRequest(), params.reauthentication())) {
      throw new BadRequestException(ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED);
    }

    // Without a screen: everything that made the GET say ISSUE is checked again.
    OAuthConsent consent = null;
    if (remembered) {
      // prompt=consent asks for the screen whatever is remembered (docs/LEDGER_*.md API-275).
      if (demand.consent() || v.kind() != OAuthRedirectKind.HTTPS || !v.client().isRegistered()) {
        throw new BadRequestException(ErrorCode.OAUTH_CONSENT_REQUIRED);
      }
      consent =
          oauthConsentRepository
              .find(userId, v.client().registeredId())
              .filter(c ->
                  OAuthScopes.parseStored(String.join(" ", c.getSilentScopes()))
                      .containsAll(granted))
              .orElseThrow(() -> new BadRequestException(ErrorCode.OAUTH_CONSENT_REQUIRED));
    }

    // The remembered consent is locked by this update before any code exists: a withdrawal of the
    // access running at the same time waits for it and then deletes the code, or has deleted the
    // consent first and this refuses (docs/LEDGER_*.md API-270).
    if (consent != null && oauthConsentRepository.touch(consent.getId()) != 1) {
      throw new BadRequestException(ErrorCode.OAUTH_CONSENT_REQUIRED);
    }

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
    authorizationCode.setScope(OAuthScopes.format(granted));
    authorizationCode.setResource(v.resource());
    authorizationCode.setAuthTime(callerSession.live().map(LiveSession::signInTime).orElse(null));
    // Only a name the document declared (checked, 60 characters at most): without one the name is
    // the host, which can be longer than the column and which OAuthClientNames falls back to
    // anyway.
    if (v.client().kind() == OAuthClientKind.METADATA_DOCUMENT
        && !v.client().name().equals(v.client().documentHost())) {
      authorizationCode.setClientName(v.client().name());
    }
    if (OAuthScopes.hasOpenId(granted)) {
      authorizationCode.setNonce(request.nonce());
    }
    authorizationCodeRepository.persist(authorizationCode);

    if (consent != null) {
      LOG.infov(
          "OAuth authorization renewed from the remembered consent of user {0} to client={1}",
          userId, clientId);
    } else {
      // Nothing is remembered for a client that is in no table (docs/LEDGER_*.md API-307).
      if (v.client().isRegistered()) {
        oauthConsentRepository.recordUnion(
            userId, v.client().registeredId(), granted, v.kind() == OAuthRedirectKind.HTTPS);
      }
      LOG.infov("OAuth authorization granted by user {0} to client={1}", userId, clientId);
    }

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
    // A client described by a document is read from the network: every check of the form of the
    // request comes first, so that a malformed request costs no read. For any other client the
    // order is the historical one, where an unknown client with a wrong challenge is an unknown
    // one.
    boolean document =
        ClientMetadataDocuments.looksLikeDocument(clientId) && clientMetadataDocuments.isEnabled();
    EnumSet<OAuthScope> granted = null;
    String resource = null;
    if (document) {
      granted = readScope(p);
      resource = readResource(p);
      checkForm(p);
    }
    OAuthClientResolver.ResolvedClient client =
        oauthClientResolver
            .forAuthorization(domainId, clientId, lock, pedalonsQueryContext.getUserIdNullable())
            .orElseThrow(() -> new BadRequestException(ErrorCode.OAUTH_CLIENT_UNKNOWN));
    OAuthRedirectKind kind =
        OAuthRedirectUris.match(client.redirectUris(), redirectUri)
            .orElseThrow(
                () -> new BadRequestException(ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED));
    if (!document) {
      // After the client and its address, before the rest (a client that does not exist stays one)
      // and in place, never as a redirection: docs/LEDGER_*.md API-270.
      granted = readScope(p);
      resource = readResource(p);
      checkForm(p);
    }
    return new Validated(client, redirectUri, kind, granted, p.state(), resource);
  }

  /** Absent, empty, unknown or too long: {@code OAUTH_SCOPE_INVALID} (docs/LEDGER_*.md API-277). */
  private static EnumSet<OAuthScope> readScope(AuthorizationParams p) {
    String scope = p.scope();
    if (scope != null && scope.length() > MAX_PARAM_LENGTH) {
      throw new BadRequestException(ErrorCode.OAUTH_SCOPE_INVALID);
    }
    return OAuthScopes.parse(scope)
        .orElseThrow(() -> new BadRequestException(ErrorCode.OAUTH_SCOPE_INVALID));
  }

  /** The resource (RFC 8707, docs/LEDGER_*.md API-305): in place too, never a redirection. */
  private @Nullable String readResource(AuthorizationParams p) {
    try {
      return oauthResources.select(p.resources());
    } catch (OAuthResources.InvalidTargetException e) {
      throw new BadRequestException(ErrorCode.OAUTH_TARGET_INVALID);
    }
  }

  private static void checkForm(AuthorizationParams p) {
    String challenge = p.codeChallenge();
    String state = p.state();
    String nonce = p.nonce();
    if (challenge == null
        || !CODE_CHALLENGE.matcher(challenge).matches()
        || !"S256".equals(p.codeChallengeMethod())
        || (p.responseMode() != null && !"query".equals(p.responseMode()))
        || (state != null && state.length() > MAX_PARAM_LENGTH)
        || (nonce != null
            && (nonce.length() > MAX_PARAM_LENGTH || INVISIBLE.matcher(nonce).find()))) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
  }

  /**
   * Exchanges an authorization code for tokens. Empty for anything that is not this application's
   * live code — unknown, expired, another site's, another {@code client_id} or {@code
   * redirect_uri}, a wrong verifier: the caller answers {@code invalid_grant} to all of them alike.
   * A code that is found is deleted whatever follows, so one failed attempt burns it — a {@link
   * InvalidTargetException} included, which therefore does not roll the transaction back.
   */
  @Transactional(dontRollbackOn = InvalidTargetException.class)
  @Public
  public Optional<OAuthTokenResponse> exchangeCode(
      String code,
      String clientId,
      String redirectUri,
      String codeVerifier,
      @Nullable String resource) {
    // The client first (lock order, class javadoc): the one of the request, then the code.
    Optional<OAuthClientResolver.ResolvedClient> client =
        oauthClientResolver.forToken(domainResolver.getDomainId(), clientId.trim(), true);
    Optional<OAuthAuthorizationCode> found =
        authorizationCodeRepository.findByCodeHashForUpdate(hashToken(code));
    if (found.isEmpty()) {
      return Optional.empty();
    }
    OAuthAuthorizationCode authorizationCode = found.get();
    authorizationCodeRepository.delete(authorizationCode);

    User user = authorizationCode.getUser();
    if (client.isEmpty()
        // A client described by a document is not read here (the token endpoint is anonymous): the
        // code was checked against it when issued, and the address presented must equal the code's.
        || (client.get().kind() != OAuthClientKind.METADATA_DOCUMENT
            && OAuthRedirectUris.match(
                    client.get().redirectUris(), authorizationCode.getRedirectUri())
                .isEmpty())
        || !authorizationCode.isValid()
        || !authorizationCode.getDomainId().equals(domainResolver.getDomainId())
        || !authorizationCode.getClientId().equals(clientId.trim())
        || !authorizationCode.getRedirectUri().equals(redirectUri.trim())
        || !Pkce.VERIFIER.matcher(codeVerifier).matches()
        || !constantTimeEquals(Pkce.challengeOf(codeVerifier), authorizationCode.getCodeChallenge())
        || user.isDeleted()) {
      return Optional.empty();
    }
    // The code is already burnt. A resource absent at the authorization is not added here.
    if (resource != null && !resource.equals(authorizationCode.getResource())) {
      throw new InvalidTargetException();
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
    // What the code holds, kept as it is: a null (a code of the previous release) reads as every
    // scope on the session too (docs/LEDGER_*.md API-270).
    session.setScope(authorizationCode.getScope());
    session.setResource(authorizationCode.getResource());
    session.setClientName(authorizationCode.getClientName());
    session.setAuthTime(authorizationCode.getAuthTime());
    authSessionRepository.persist(session);
    userRepository.recordLogin(user.getId());

    LOG.infov(
        "OAuth session opened for user {0}, client={1}",
        user.getId(), authorizationCode.getClientId());

    // After the persist: the access token names the session, which revoking it ends at once.
    String accessToken = deviceJwtService.generateAccessToken(user, session);
    Set<OAuthScope> scopes = OAuthScopes.parseStored(authorizationCode.getScope());
    String idToken =
        OAuthScopes.hasOpenId(scopes)
            ? idTokenService.issue(
                user,
                authorizationCode.getClientId(),
                authorizationCode.getNonce(),
                accessToken,
                authorizationCode.getAuthTime())
            : null;
    return Optional.of(
        new OAuthTokenResponse(
            accessToken,
            "Bearer",
            deviceJwtService.getAccessTokenExpirySeconds(),
            refreshToken,
            idToken,
            OAuthScopes.format(scopes)));
  }

  /**
   * Renews the access of a session this flow opened. Empty for anything else: an unknown token, a
   * session revoked or expired, another site's, or one of the site, the app or a device — those
   * refresh where they were opened — or a {@code client_id} that is not the session's, or whose
   * application was deleted. A wrong {@code client_id} rotates nothing: the session stays
   * refreshable with the right one.
   *
   * <p>{@code scope}, when sent, must be included in what the session holds, else {@link
   * InvalidScopeException} before anything is written; the token keeps the session's scopes, and a
   * reduction is not supported (docs/LEDGER_*.md API-270). {@code resource}, when sent, must be the
   * access's own, else {@link InvalidTargetException} (docs/LEDGER_*.md API-305). The client and the session are judged
   * first: a token of another client says nothing of its scopes.
   */
  @Transactional
  @Public
  public Optional<OAuthTokenResponse> refresh(
      String refreshToken, String clientId, @Nullable String scope, @Nullable String resource) {
    Long domainId = domainResolver.getDomainId();
    String presentedClient = clientId.trim();
    // The client first (lock order, class javadoc), before the session is read or rotated.
    if (oauthClientResolver.forToken(domainId, presentedClient, true).isEmpty()) {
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
                // A resource withdrawn from the setting is no longer served; a different one
                // than the access's is refused (docs/LEDGER_*.md API-305).
                String heldResource = session.getResource();
                if ((heldResource != null && !oauthResources.isKnown(heldResource))
                    || (resource != null && !resource.equals(heldResource))) {
                  throw new InvalidTargetException();
                }
                if (scope != null && !scope.isBlank()) {
                  Set<OAuthScope> held = OAuthScopes.parseStored(session.getScope());
                  if (!OAuthScopes.parse(scope).map(held::containsAll).orElse(false)) {
                    throw new InvalidScopeException();
                  }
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
            deviceJwtService.generateAccessToken(session.getUser(), session),
            refresh.nextToken(),
            OAuthScopes.parseStored(session.getScope())));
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
              .map(t -> t.sessionId())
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

  private OAuthTokenResponse tokenResponse(
      String accessToken, @Nullable String refreshToken, Set<OAuthScope> scopes) {
    return new OAuthTokenResponse(
        accessToken,
        "Bearer",
        deviceJwtService.getAccessTokenExpirySeconds(),
        refreshToken,
        null,
        OAuthScopes.format(scopes));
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

  private static final class NotRefreshable extends RuntimeException {
    private static final long serialVersionUID = 1L;
  }
}
