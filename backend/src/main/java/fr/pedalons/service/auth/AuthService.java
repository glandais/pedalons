package fr.pedalons.service.auth;

import static fr.pedalons.common.TokenUtils.generateOtpCode;
import static fr.pedalons.common.TokenUtils.generateSecureToken;
import static fr.pedalons.common.TokenUtils.hashToken;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.InternalException;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.AuthToken;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.auth.request.CentralReturnRequest;
import fr.pedalons.dto.auth.request.OtpRequest;
import fr.pedalons.dto.auth.request.RegisterRequest;
import fr.pedalons.dto.auth.response.AuthResponse;
import fr.pedalons.dto.auth.response.AuthResult;
import fr.pedalons.dto.auth.response.EmailLinkPreviewResponse;
import fr.pedalons.dto.auth.response.RefreshResult;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.AuthTokenType;
import fr.pedalons.enums.EmailLinkKind;
import fr.pedalons.infrastructure.hibernate.AdvisoryLock;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.AuthTokenRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.ResolvedSite;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.security.annotation.Public;
import fr.pedalons.service.user.UserService;
import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.logging.Log;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class AuthService {

  /** Of a random secret nobody knows, at the cost of the real ones — see {@link #spendABcrypt}. */
  private static final String UNUSABLE_PASSWORD_HASH =
      BcryptUtil.bcryptHash(generateSecureToken().toCharArray());

  @Inject UserRepository userRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject OAuthConsentRepository oauthConsentRepository;
  @Inject RefreshTokenRotation refreshTokenRotation;
  @Inject AuthTokenRepository authTokenRepository;
  @Inject AdvisoryLock advisoryLock;
  @Inject JwtService jwtService;
  @Inject AuthEmailService authEmailService;
  @Inject PasskeyService passkeyService;
  @Inject DomainResolver domainResolver;
  @Inject fr.pedalons.repository.platform.DomainRepository domainRepository;
  @Inject PedalonsQueryContext queryContext;
  @Inject AuthThrottle authThrottle;
  @Inject UserService userService;
  @Inject CentralSignInService centralSignInService;

  @ConfigProperty(name = "pedalons.auth.refresh-token.expiry-days", defaultValue = "30")
  int refreshTokenExpiryDays;

  @ConfigProperty(name = "pedalons.auth.otp.expiry-minutes", defaultValue = "5")
  int otpExpiryMinutes;

  @ConfigProperty(name = "pedalons.auth.otp.max-attempts", defaultValue = "3")
  int otpMaxAttempts;

  @ConfigProperty(name = "pedalons.auth.otp.rate-limit-window-minutes", defaultValue = "5")
  int otpRateLimitWindowMinutes;

  /**
   * Wrong codes a login OTP survives. With {@code otp.max-attempts} codes per window, a guesser gets
   * 3 × 5 tries out of a million every 5 minutes instead of an unbounded run.
   */
  @ConfigProperty(name = "pedalons.auth.otp.max-verify-attempts", defaultValue = "5")
  int otpMaxVerifyAttempts;

  @ConfigProperty(name = "pedalons.auth.email-verification.expiry-hours", defaultValue = "24")
  int emailVerificationExpiryHours;

  /**
   * Address-change mails one account may trigger per window, whatever the addresses: the limit per
   * address alone lets an account write to any number of them (docs/LEDGER_*.md SEC-54).
   */
  @ConfigProperty(name = "pedalons.auth.email-change.max-per-window", defaultValue = "5")
  int emailChangeMaxPerWindow;

  @ConfigProperty(
      name = "pedalons.auth.email-change.rate-limit-window-minutes",
      defaultValue = "60")
  int emailChangeWindowMinutes;

  @ConfigProperty(name = "pedalons.auth.password-reset.expiry-hours", defaultValue = "1")
  int passwordResetExpiryHours;

  /**
   * Not {@code @Transactional}, like the three other methods that e-mail a token: the token is
   * committed first and the mail sent after. Sent inside the transaction, a slow SMTP relay held it
   * open until the reaper aborted it, and the visitor got a 500 for a failure that was not theirs.
   * A delivery failure still reaches the caller here — a sign-up whose mail never left must say so,
   * and trying again invalidates the orphaned token.
   *
   * <p>An address that already has an account is answered alike, limits and failures included: only
   * its mailbox learns it (docs/LEDGER_*.md SEC-64).
   */
  @Public
  public void register(RegisterRequest request) {
    Verification verification =
        QuarkusTransaction.joiningExisting().call(() -> createPendingRegistration(request));
    if (verification == null) {
      // Over the limit: answered like an accepted sign-up, nothing sent (docs/LEDGER_*.md SEC-59).
      return;
    }
    sendVerification(request.email(), verification);
  }

  /**
   * A token to mail, and the {@code alias:<tsid>} of the team site to name on its link, if the
   * request asked for a usable one (docs/LEDGER_*.md API-291).
   */
  private record IssuedLink(String token, @Nullable String returnSite) {}

  /**
   * What a sign-up or an address change mails.
   *
   * @param token null when the address already has an account: its holder is told so instead
   */
  private record Verification(
      String displayName, @Nullable String token, @Nullable String returnSite) {}

  /**
   * The verification mail of a sign-up or an address change, whose failure the visitor must hear
   * about — named, not as a bare 500: nothing was created (the account only exists once the address
   * is verified), and trying again works, the new token replacing the orphaned one.
   */
  private void sendVerification(String email, Verification verification) {
    try {
      String token = verification.token();
      if (token == null) {
        authEmailService.sendAccountExistsEmail(email);
      } else {
        authEmailService.sendVerificationEmail(
            email, verification.displayName(), token, verification.returnSite());
      }
    } catch (RuntimeException e) {
      throw new InternalException(ErrorCode.EMAIL_NOT_SENT, e);
    }
  }

  /** Null when no link is issued: three in the window already, as for a code or a reset. */
  private @Nullable Verification createPendingRegistration(RegisterRequest request) {
    Domain domain = domainResolver.getDomain();

    // No account to lock here (the code and the reset lock the account row, SEC-35): serialise on
    // the address and the site instead, until the commit. The count, the invalidation and the
    // insert are a check-then-act that concurrent sign-ups would each pass blind to the others'
    // uncommitted links (docs/LEDGER_*.md SEC-59).
    advisoryLock.lockUntilEndOfTransaction("register:" + domain.getId() + ":" + request.email());

    // Rate limit, same window and count as the code and the password reset: the address did not
    // ask for these mails. Checked before the invalidation, so the last link stays valid.
    long recentCount =
        authTokenRepository.countRecentByEmailAndType(
            request.email(),
            AuthTokenType.EMAIL_VERIFICATION,
            otpRateLimitWindowMinutes,
            domain.getId());
    if (recentCount >= otpMaxAttempts) {
      Log.warnf(
          "Registration rate limit exceeded for email=%s domain=%d",
          request.email(), domain.getId());
      return null;
    }

    // Invalidate any existing verification tokens for this email
    authTokenRepository.invalidateByEmailAndType(
        request.email(), AuthTokenType.EMAIL_VERIFICATION, domain.getId());

    // After the limit, not before: skipped for a taken address, it would tell the two apart.
    if (userRepository.findByEmailAndDomain(domain.getId(), request.email()).isPresent()) {
      persistSpentToken(
          new AuthToken(
              request.email(),
              hashToken(generateSecureToken()),
              AuthTokenType.EMAIL_VERIFICATION,
              Instant.now().plus(Duration.ofHours(emailVerificationExpiryHours)),
              domain.getId()));
      return new Verification(request.displayName(), null, null);
    }

    // Generate verification token
    String token = generateSecureToken();
    String tokenHash = hashToken(token);

    // Create pending registration token with domain info
    AuthToken authToken =
        new AuthToken(
            request.email(),
            tokenHash,
            AuthTokenType.EMAIL_VERIFICATION,
            Instant.now().plus(Duration.ofHours(emailVerificationExpiryHours)),
            domain.getId());
    authToken.setPendingDisplayName(request.displayName());
    authToken.setPendingDomainId(domain.getId());
    // Bean Validation refuses a request without acceptTerms: reaching here means they were
    // accepted.
    authToken.setPendingTermsAcceptedAt(authToken.getCreatedAt());
    // Where the e-mailed link brings back to, on whatever device (docs/LEDGER_*.md API-269); an
    // invalid return is ignored, never an error.
    CentralSignInService.CentralReturn back =
        centralSignInService.sanitizeReturn(request.returnTo());
    if (back != null) {
      authToken.setReturnAliasId(back.aliasId());
      authToken.setReturnPath(back.path());
    }
    authTokenRepository.persist(authToken);
    return new Verification(request.displayName(), token, back == null ? null : back.site());
  }

  /**
   * The row of a mail that carries no link, its address having an account already: it only counts
   * towards the limits, and opens nothing — spent from the start, of a secret nobody was given
   * (docs/LEDGER_*.md SEC-64).
   */
  private void persistSpentToken(AuthToken authToken) {
    authToken.markUsed();
    authTokenRepository.persist(authToken);
  }

  /**
   * What a mailed link is about, without spending it. The page shows this address before anything
   * happens: the link alone never signs anyone in, so a link someone forwards cannot land its reader
   * in an account that is not theirs unaware (docs/LEDGER_*.md SEC-9, audit M5).
   */
  @Transactional
  @Public
  public EmailLinkPreviewResponse previewEmailLink(String token) {
    AuthToken authToken = findEmailLinkToken(token);
    EmailLinkKind kind =
        authToken.getTokenType() == AuthTokenType.EMAIL_CHANGE
            ? EmailLinkKind.EMAIL_CHANGE
            : EmailLinkKind.SIGN_UP;
    return new EmailLinkPreviewResponse(authToken.getEmail(), kind);
  }

  /**
   * Creates the account a sign-up link verifies, with the password chosen now, by whoever holds the
   * mailbox. Chosen at sign-up, it belonged to whoever typed the address — someone else's, possibly
   * — and survived its owner's click (docs/LEDGER_*.md SEC-24, audit L4). A token issued before this
   * change still carries a pending hash in a column the entity no longer maps (docs/LEDGER_*.md
   * API-57): it is never read.
   */
  @Transactional
  @Public
  public AuthResult activateAccount(
      String token, String password, String userAgent, String ipAddress) {
    AuthToken authToken = findEmailLinkToken(token);
    if (authToken.getTokenType() != AuthTokenType.EMAIL_VERIFICATION) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }

    // Under the address's lock, the one a sign-up takes: a second activation of this link waits
    // here, and finds it spent (docs/LEDGER_*.md API-327).
    advisoryLock.lockUntilEndOfTransaction(
        "register:" + authToken.getDomainId() + ":" + authToken.getEmail());
    authTokenRepository.getEntityManager().refresh(authToken);
    if (!authToken.isValid()) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }

    // Get the domain from the token
    Long domainId =
        Objects.requireNonNull(
            authToken.getPendingDomainId(), "Pending domain ID should not be null");
    Domain domain =
        domainRepository
            .findActiveById(domainId)
            .orElseThrow(() -> new BadRequestException(ErrorCode.DOMAIN_NOT_FOUND));

    // Taken since the sign-up, e.g. by an address change: signing in is what remains.
    if (userRepository.findByEmailAndDomain(domainId, authToken.getEmail()).isPresent()) {
      throw new ConflictException(ErrorCode.EMAIL_ALREADY_EXISTS);
    }
    authToken.markUsed();

    // Create user from pending data
    String displayName =
        Objects.requireNonNull(
            authToken.getPendingDisplayName(), "Pending display name should not be null");
    User user = new User(domain, authToken.getEmail(), displayName);
    user.setPasswordHash(BcryptUtil.bcryptHash(password.toCharArray()));
    user.markEmailVerified();
    user.recordLogin();
    // Accepted on the sign-up form, recorded on the token by register. A token issued before the
    // form asked carries none, and the account records none.
    user.setTermsAcceptedAt(authToken.getPendingTermsAcceptedAt());
    userRepository.persist(user);

    return withContinuation(createAuthResult(user, userAgent, ipAddress), authToken);
  }

  /**
   * Applies an address change once its link is followed. Opens no session: the member asked for it
   * signed in, and a session here would sign whoever follows the link into the account that asked
   * — the login CSRF of audit M5 (docs/LEDGER_*.md SEC-9). A signed-in client refreshes its user.
   */
  @Transactional
  @Public
  public void confirmEmailChange(String token) {
    AuthToken authToken = findEmailLinkToken(token);
    if (authToken.getTokenType() != AuthTokenType.EMAIL_CHANGE) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }

    User user = lockAccountThenRecheck(authToken);
    Long domainId = authToken.getDomainId();
    authToken.markUsed();

    String newEmail = authToken.getEmail();

    // Re-check collision at verify time (another account may have claimed it meanwhile), under the
    // address's lock: a sign-up link activated at the same time takes it too (API-327).
    advisoryLock.lockUntilEndOfTransaction("register:" + domainId + ":" + newEmail);
    userRepository
        .findByEmailAndDomain(domainId, newEmail)
        .ifPresent(existing -> {
          if (!existing.getId().equals(user.getId())) {
            throw new ConflictException(ErrorCode.EMAIL_ALREADY_EXISTS);
          }
        });

    user.setEmail(newEmail);
    user.markEmailVerified();
    userRepository.persist(user);
    // What was mailed to the previous address no longer opens the account
    // (docs/LEDGER_*.md SEC-65).
    authTokenRepository.invalidateByUserAndType(
        user.getId(), AuthTokenType.PASSWORD_RESET, domainId);
    authTokenRepository.invalidateByUserAndType(user.getId(), AuthTokenType.OTP, domainId);
  }

  /**
   * The account a mailed link acts on, its row locked until the commit. Account first, then the
   * token: the requests that issue these links lock in the same order, and the other way round the
   * two would deadlock. A newer request may have spent the link while we waited for the lock, hence
   * the second look at it (docs/LEDGER_*.md SEC-39, SEC-54). Call it before {@code markUsed}: the
   * refresh would undo it.
   */
  private User lockAccountThenRecheck(AuthToken authToken) {
    User requester = authToken.getUser();
    if (requester == null) {
      throw new BadRequestException(ErrorCode.USER_NOT_FOUND);
    }
    User user =
        userRepository
            .findActiveByIdAndDomainForUpdate(authToken.getDomainId(), requester.getId())
            .orElseThrow(() -> new BadRequestException(ErrorCode.USER_NOT_FOUND));
    authTokenRepository.getEntityManager().refresh(authToken);
    if (!authToken.isValid()) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }
    return user;
  }

  /** A sign-up or address-change link, unspent, on the site that mailed it. */
  private AuthToken findEmailLinkToken(String token) {
    AuthToken authToken =
        authTokenRepository
            .findValidByTokenHashAndDomain(hashToken(token), domainResolver.getDomainId())
            .orElseThrow(() -> new BadRequestException(ErrorCode.TOKEN_INVALID));
    if (authToken.getTokenType() != AuthTokenType.EMAIL_VERIFICATION
        && authToken.getTokenType() != AuthTokenType.EMAIL_CHANGE) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }
    return authToken;
  }

  /**
   * Starts changing the signed-in user's email address. Sends a verification link to the new
   * address; the change is only applied once that link is followed. An address used by another
   * account in the domain is answered alike, and its holder told by mail (docs/LEDGER_*.md SEC-64).
   *
   * <p>The mail leaves after the commit, and its failure reaches the caller — see {@link
   * #register}.
   */
  @Logged
  public void requestEmailChange(String newEmail) {
    String normalized = newEmail.toLowerCase(java.util.Locale.ROOT).trim();
    Verification change =
        QuarkusTransaction.joiningExisting().call(() -> createEmailChangeToken(normalized));
    if (change != null) {
      sendVerification(normalized, change);
    }
  }

  /** Null when the rate limit withholds the mail. */
  private @Nullable Verification createEmailChangeToken(String normalized) {
    User caller = queryContext.getUser();
    Long domainId = caller.getDomain().getId();
    // The account row stays locked until the commit: the count, the invalidation and the insert
    // below are a check-then-act, like createOtp's (docs/LEDGER_*.md SEC-35, SEC-54).
    User user =
        userRepository
            .findActiveByIdAndDomainForUpdate(domainId, caller.getId())
            .orElseThrow(ForbiddenException::new);

    // Rate limit (mirrors OTP/password-reset). Silent to avoid probing which emails are taken.
    long recentCount =
        authTokenRepository.countRecentByEmailAndType(
            normalized, AuthTokenType.EMAIL_CHANGE, otpRateLimitWindowMinutes, domainId);
    if (recentCount >= otpMaxAttempts) {
      Log.warnf(
          "Email-change rate limit exceeded for user=%d domain=%d scope=address",
          user.getId(), domainId);
      return null;
    }
    // Per account as well, whatever the addresses: the limit above protects one inbox, this one the
    // domain's sending reputation (docs/LEDGER_*.md SEC-54). Silent like the one above; the last
    // link sent stays valid.
    long recentByAccount =
        authTokenRepository.countRecentByUserAndType(
            user.getId(), AuthTokenType.EMAIL_CHANGE, emailChangeWindowMinutes, domainId);
    if (recentByAccount >= emailChangeMaxPerWindow) {
      Log.warnf(
          "Email-change rate limit exceeded for user=%d domain=%d scope=account",
          user.getId(), domainId);
      return null;
    }

    // One pending address change per account: a new request spends the previous link, whatever
    // address it was for (docs/LEDGER_*.md SEC-41).
    authTokenRepository.invalidateByUserAndType(user.getId(), AuthTokenType.EMAIL_CHANGE, domainId);

    String token = generateSecureToken();
    AuthToken authToken =
        new AuthToken(
            user,
            normalized,
            hashToken(token),
            AuthTokenType.EMAIL_CHANGE,
            Instant.now().plus(Duration.ofHours(emailVerificationExpiryHours)),
            domainId);
    // Another account's address: no auto-merge, and no word of it to the caller. After the limits,
    // as at sign-up.
    boolean taken =
        userRepository
            .findByEmailAndDomain(domainId, normalized)
            .filter(existing -> !existing.getId().equals(user.getId()))
            .isPresent();
    if (taken) {
      persistSpentToken(authToken);
      return new Verification(user.getDisplayName(), null, null);
    }
    authTokenRepository.persist(authToken);
    return new Verification(user.getDisplayName(), token, null);
  }

  /**
   * The code is committed before the mail leaves, the answer does not wait for the relay, and a
   * delivery failure is only logged: neither the answer nor its delay tells whether the address has
   * an account (docs/LEDGER_*.md SEC-64), and the visitor can ask for another code.
   */
  @Public
  public void requestOtp(OtpRequest request) {
    String otpCode = QuarkusTransaction.joiningExisting().call(() -> createOtp(request));
    if (otpCode != null) {
      authEmailService.sendOtpEmail(request.email(), otpCode);
    }
  }

  /** Null when no code is issued: unknown or unverified address, or rate limit. */
  private @Nullable String createOtp(OtpRequest request) {
    Domain domain = domainResolver.getDomain();
    // The account row stays locked until the commit: the count, the invalidation and the insert
    // below are a check-then-act, which two concurrent requests would each pass blind to the
    // other's uncommitted code — more codes than the rate limit, several live at once
    // (docs/LEDGER_*.md SEC-35).
    User user =
        userRepository.findByEmailAndDomainForUpdate(domain.getId(), request.email()).orElse(null);

    // Always respond success to prevent email enumeration
    if (user == null || !user.isEmailVerified()) {
      return null;
    }

    // Rate limiting: check if too many OTP requests in the window
    long recentCount =
        authTokenRepository.countRecentByEmailAndType(
            request.email(), AuthTokenType.OTP, otpRateLimitWindowMinutes, domain.getId());
    if (recentCount >= otpMaxAttempts) {
      Log.warnf("OTP rate limit exceeded for email=%s domain=%d", request.email(), domain.getId());
      return null;
    }

    // Invalidate any existing OTPs for this email
    authTokenRepository.invalidateByEmailAndType(
        request.email(), AuthTokenType.OTP, domain.getId());

    // Generate 6-digit OTP code
    String otpCode = generateOtpCode();
    String tokenHash = hashToken(otpCode);

    AuthToken authToken =
        new AuthToken(
            user,
            request.email(),
            tokenHash,
            AuthTokenType.OTP,
            Instant.now().plus(Duration.ofMinutes(otpExpiryMinutes)),
            domain.getId());
    authTokenRepository.persist(authToken);
    return otpCode;
  }

  // A wrong code throws, and the default rollback would erase the failed attempt it just counted.
  @Transactional(dontRollbackOn = BadRequestException.class)
  @Public
  public AuthResult verifyOtp(String email, String code, String userAgent, String ipAddress) {
    Long domainId = domainResolver.getDomainId();
    String tokenHash = hashToken(code);
    // Account row first, then the code: createOtp locks in the same order (docs/LEDGER_*.md
    // SEC-35). Taking the code first would deadlock a login against a request for a new code — the
    // login holding the code and waiting on the account for recordLogin, the request holding the
    // account and waiting on the code to invalidate it. An address without an account locks
    // nothing here: it has no code either.
    userRepository.findByEmailAndDomainForUpdate(domainId, email);
    // Locked: concurrent guesses would otherwise each write back a stale counter (docs/LEDGER_*.md
    // SEC-34).
    AuthToken authToken =
        authTokenRepository
            .findValidByEmailAndTypeForUpdate(email, AuthTokenType.OTP, domainId)
            .orElse(null);
    if (authToken == null) {
      logFailedLogin("otp", "no_valid_code", email, domainId, ipAddress);
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }

    // Verify the code matches (constant-time comparison to prevent timing attacks)
    if (!MessageDigest.isEqual(
        authToken.getTokenHash().getBytes(StandardCharsets.UTF_8),
        tokenHash.getBytes(StandardCharsets.UTF_8))) {
      authToken.recordFailedAttempt(otpMaxVerifyAttempts);
      logFailedLogin("otp", "wrong_code", email, domainId, ipAddress);
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }

    authToken.markUsed();

    User user = authToken.getUser();
    if (user == null || !isStillTheAddressOf(user, authToken)) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }

    userRepository.recordLogin(user.getId());

    return createAuthResult(user, userAgent, ipAddress);
  }

  /**
   * Past {@code pedalons.auth.password.max-failures} wrong passwords for the address, answers 429
   * without looking further (docs/LEDGER_*.md SEC-7, audit M4). Every failure counts, an unknown
   * address's too: the limit must not tell which addresses have an account. The guess is counted
   * before the bcrypt and only the right password takes it back (docs/LEDGER_*.md SEC-36).
   */
  @Transactional
  @Public
  public AuthResult loginWithPassword(
      String email, String password, String userAgent, String ipAddress) {
    Domain domain = domainResolver.getDomain();
    authThrottle.admitPassword(domain.getId(), email);
    User user = userRepository.findByEmailAndDomain(domain.getId(), email).orElse(null);
    if (user == null) {
      spendABcrypt(password);
      logFailedLogin("password", "unknown_account", email, domain.getId(), ipAddress);
      throw invalidPassword();
    }

    if (user.getPasswordHash() == null) {
      // Return INVALID_CREDENTIALS to avoid leaking whether the account exists
      // (same response as user-not-found above)
      spendABcrypt(password);
      logFailedLogin("password", "no_password", email, domain.getId(), ipAddress);
      throw invalidPassword();
    }

    if (!BcryptUtil.matches(password.toCharArray(), user.getPasswordHash())) {
      logFailedLogin("password", "wrong_password", email, domain.getId(), ipAddress);
      throw invalidPassword();
    }

    authThrottle.clearPassword(domain.getId(), email);
    userRepository.recordLogin(user.getId());
    return createAuthResult(user, userAgent, ipAddress);
  }

  /** Same shape as {@link #requestOtp}: token committed first, mail sent after the answer. */
  @Public
  public void requestPasswordReset(String email) {
    requestPasswordReset(email, null);
  }

  /** As above, the e-mailed link bringing back to a team site (docs/LEDGER_*.md API-269). */
  @Public
  public void requestPasswordReset(String email, @Nullable CentralReturnRequest returnTo) {
    IssuedLink link =
        QuarkusTransaction.joiningExisting().call(() -> createPasswordResetToken(email, returnTo));
    if (link != null) {
      authEmailService.sendPasswordResetEmail(email, link.token(), link.returnSite());
    }
  }

  /** Null when no token is issued: unknown or unverified address, or rate limit. */
  private @Nullable IssuedLink createPasswordResetToken(
      String email, @Nullable CentralReturnRequest returnTo) {
    Domain domain = domainResolver.getDomain();
    // Locked until the commit, as in createOtp: the count, the invalidation and the insert below
    // are a check-then-act (docs/LEDGER_*.md SEC-35, SEC-39).
    User user = userRepository.findByEmailAndDomainForUpdate(domain.getId(), email).orElse(null);

    // Always respond success to prevent email enumeration
    if (user == null || !user.isEmailVerified()) {
      return null;
    }

    // Rate limit
    long recentCount =
        authTokenRepository.countRecentByEmailAndType(
            email, AuthTokenType.PASSWORD_RESET, otpRateLimitWindowMinutes, domain.getId());
    if (recentCount >= otpMaxAttempts) {
      Log.warnf("Password reset rate limit exceeded for email=%s domain=%d", email, domain.getId());
      return null;
    }

    // Invalidate existing reset tokens
    authTokenRepository.invalidateByEmailAndType(
        email, AuthTokenType.PASSWORD_RESET, domain.getId());

    String token = generateSecureToken();
    String tokenHash = hashToken(token);

    AuthToken authToken =
        new AuthToken(
            user,
            email,
            tokenHash,
            AuthTokenType.PASSWORD_RESET,
            Instant.now().plus(Duration.ofHours(passwordResetExpiryHours)),
            domain.getId());
    CentralSignInService.CentralReturn back = centralSignInService.sanitizeReturn(returnTo);
    if (back != null) {
      authToken.setReturnAliasId(back.aliasId());
      authToken.setReturnPath(back.path());
    }
    authTokenRepository.persist(authToken);
    return new IssuedLink(token, back == null ? null : back.site());
  }

  @Transactional
  @Public
  public AuthResult resetPassword(
      String token, String newPassword, String userAgent, String ipAddress) {
    String tokenHash = hashToken(token);

    AuthToken authToken =
        authTokenRepository
            .findValidByTokenHashAndDomain(tokenHash, domainResolver.getDomainId())
            .orElseThrow(() -> new BadRequestException(ErrorCode.TOKEN_INVALID));

    if (authToken.getTokenType() != AuthTokenType.PASSWORD_RESET) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }

    User user = lockAccountThenRecheck(authToken);
    if (!isStillTheAddressOf(user, authToken)) {
      throw new BadRequestException(ErrorCode.TOKEN_INVALID);
    }
    authToken.markUsed();

    user.setPasswordHash(BcryptUtil.bcryptHash(newPassword.toCharArray()));
    user.recordLogin();
    // A reset is what someone does when the password leaked: every session opened with it —
    // browsers, the app, paired GPS devices — ends here, and only the one below survives
    // (docs/LEDGER_*.md SEC-20, audit L1). Before it, not after: this bulk update would revoke it.
    authSessionRepository.revokeAllByUserId(user.getId());
    // The applications they authorized ask again (docs/LEDGER_*.md API-270).
    oauthConsentRepository.deleteByUser(user.getId());
    // A pending address change ends with the sessions (docs/LEDGER_*.md SEC-41).
    authTokenRepository.invalidateByUserAndType(
        user.getId(), AuthTokenType.EMAIL_CHANGE, user.getDomain().getId());

    return withContinuation(createAuthResult(user, userAgent, ipAddress), authToken);
  }

  /** A code or a link counts only while its mailbox is the account's (docs/LEDGER_*.md SEC-65). */
  private static boolean isStillTheAddressOf(User user, AuthToken authToken) {
    return user.getEmail().equalsIgnoreCase(authToken.getEmail());
  }

  /** The result with where to continue on the team site the link was asked from, if any. */
  private AuthResult withContinuation(AuthResult result, AuthToken authToken) {
    return centralSignInService
        .continuation(authToken)
        .map(continueTo ->
            new AuthResult(
                result.response().toBuilder().continueTo(continueTo).build(),
                result.refreshToken()))
        .orElse(result);
  }

  @Transactional
  @Public
  public AuthResult authenticateWithPasskey(
      Map<String, Object> response, String userAgent, String ipAddress) {
    // Resolved before the verification: once it has failed, the transaction can no longer reach
    // the database, and resolving the domain then turned a refused passkey into a 500.
    Long domainId = domainResolver.getDomainId();
    User user;
    try {
      user = passkeyService.verifyAuthentication(response);
    } catch (PedalonsException e) {
      // No address here: the assertion names a credential, and a failed one names nobody sure.
      logFailedLogin("passkey", e.getErrorCode().name(), null, domainId, ipAddress);
      throw e;
    }
    userRepository.recordLogin(user.getId());
    return createAuthResult(user, userAgent, ipAddress);
  }

  /**
   * A new access token, and a new refresh token in place of the one presented (audit M7,
   * docs/LEDGER_*.md SEC-27) — see {@link RefreshTokenRotation} for the grace and the replay.
   *
   * <p>Inside the grace of a rotation made by another refresh, no new refresh token: the winner's is
   * already in the shared cookie or the app's storage.
   */
  @Transactional
  @Public
  public RefreshResult refreshToken(String refreshToken) {
    ResolvedSite site = domainResolver.getResolvedSite();
    RefreshTokenRotation.Refresh refresh =
        refreshTokenRotation.refresh(refreshToken, session -> checkRefreshable(session, site));
    return switch (refresh.outcome()) {
      case ROTATED, IN_GRACE ->
          new RefreshResult(
              refreshResponse(Objects.requireNonNull(refresh.session())), refresh.nextToken());
      case UNKNOWN -> throw new ForbiddenException();
    };
  }

  /**
   * Refuses a session that is no longer alive, that belongs to another site, or that an external
   * application or a paired device holds: refreshed here it would get the site's access token, which
   * names no session, so outlives its revocation by up to fifteen minutes (docs/LEDGER_*.md API-199)
   * and passes for the member's own (API-203). Those refresh on {@code /api/oauth/token} and {@code
   * /api/device/oauth/token}.
   *
   * <p>A session opened through an alias's central sign-in refreshes on that alias only, and a
   * session of the main site never refreshes on an alias (docs/LEDGER_*.md API-269).
   */
  private static void checkRefreshable(AuthSession session, ResolvedSite site) {
    if (!session.isValid()) {
      throw new BadRequestException(ErrorCode.SESSION_EXPIRED);
    }
    if (session.isDelegated()) {
      throw new ForbiddenException();
    }
    if (!session.getUser().getDomain().getId().equals(site.domain().getId())) {
      throw new ForbiddenException();
    }
    if (!Objects.equals(session.getAliasId(), site.aliasId())) {
      throw new ForbiddenException();
    }
  }

  private AuthResponse refreshResponse(AuthSession session) {
    User user = session.getUser();
    return AuthResponse.builder()
        .accessToken(jwtService.generateAccessToken(user, session))
        .expiresIn(jwtService.getAccessTokenExpirySeconds())
        .user(userService.toDto(user))
        .build();
  }

  @Transactional
  @Public
  public void logout(@Nullable String refreshToken) {
    if (refreshToken == null || refreshToken.isBlank()) {
      return;
    }

    String tokenHash = hashToken(refreshToken);
    // The previous token too: a client that signs out with the token a concurrent refresh has just
    // rotated away still means to end its session (docs/LEDGER_*.md SEC-27).
    authSessionRepository
        .findByRefreshTokenHash(tokenHash)
        .or(() -> authSessionRepository.findByPreviousRefreshTokenHash(tokenHash))
        .ifPresent(AuthSession::revoke);
  }

  /**
   * Ends the session a browser held when it signed in again, with the refresh token its cookie
   * carried: the new cookie takes its place, so nobody could use that session nor end it, and it
   * would live its 30 days (docs/LEDGER_*.md API-275). Called once the sign-in has succeeded: a
   * failed or abandoned one keeps the session. The app, which has no cookie, does it itself.
   */
  @Transactional
  @Public
  public void endReplacedSession(@Nullable String previousRefreshToken) {
    logout(previousRefreshToken);
  }

  @Transactional
  @Logged
  public void logoutAll() {
    User user = queryContext.getUser();
    authSessionRepository.revokeAllByUserId(user.getId());
    // The applications they authorized ask again (docs/LEDGER_*.md API-270).
    oauthConsentRepository.deleteByUser(user.getId());
    // A pending address change ends with the sessions (docs/LEDGER_*.md SEC-41).
    authTokenRepository.invalidateByUserAndType(
        user.getId(), AuthTokenType.EMAIL_CHANGE, user.getDomain().getId());
  }

  /**
   * One WARN line per failed sign-in, so that brute force and credential stuffing show up in Loki
   * (docs/LEDGER_*.md SEC-23, audit L14). The answer to the visitor stays the same whatever the
   * reason — only this line tells an unknown account from a wrong password. Never the password nor
   * the code: the privacy policy promises no credential in the logs, and a typo'd password is often
   * one digit away from the real one. The caller passes the domain it resolved before failing:
   * this line must not touch the database, whose transaction a failed verification may have
   * broken.
   */
  private void logFailedLogin(
      String method, String reason, @Nullable String email, Long domainId, String ipAddress) {
    Log.warnf(
        "Login failed method=%s reason=%s email=%s domain=%d ip=%s",
        method, reason, email, domainId, ipAddress);
  }

  /**
   * The bcrypt a wrong password costs, when there is no hash to compare with: answered at once, a
   * refusal told by its delay that the address has no account (docs/LEDGER_*.md SEC-64, audit L3).
   */
  private static void spendABcrypt(String password) {
    BcryptUtil.matches(password.toCharArray(), UNUSABLE_PASSWORD_HASH);
  }

  /** Already counted by {@link AuthThrottle#admitPassword}. */
  private BadRequestException invalidPassword() {
    return new BadRequestException(ErrorCode.INVALID_CREDENTIALS);
  }

  public User getUserByEmail(String email) {
    Domain domain = domainResolver.getDomain();
    return userRepository
        .findByEmailAndDomain(domain.getId(), email)
        .orElseThrow(NotFoundException::new);
  }

  /**
   * Creates an auth result for the given user, including access token, refresh token, and session.
   */
  public AuthResult createAuthResult(User user, String userAgent, String ipAddress) {
    return createAuthResult(user, userAgent, ipAddress, null);
  }

  /**
   * As above; {@code aliasId} is the alias whose central sign-in opens the session, null for every
   * other (docs/LEDGER_*.md API-269): such a session is refreshed, and its tokens count, on that
   * alias only.
   */
  public AuthResult createAuthResult(
      User user, String userAgent, String ipAddress, @Nullable Long aliasId) {
    String refreshToken = generateSecureToken();
    String refreshTokenHash = hashToken(refreshToken);

    // Create session
    AuthSession session =
        new AuthSession(
            user, refreshTokenHash, Instant.now().plus(Duration.ofDays(refreshTokenExpiryDays)));
    session.setUserAgent(userAgent);
    session.setIpAddress(ipAddress);
    session.setAliasId(aliasId);
    // Every caller of this method has just proven who the person is; a team domain's session comes
    // from a sign-in made earlier on the main site, so it records none (docs/LEDGER_*.md API-275).
    session.setAuthTime(aliasId == null ? Instant.now() : null);
    authSessionRepository.persist(session);

    // After the persist: the access token names the session (docs/LEDGER_*.md API-268).
    String accessToken = jwtService.generateAccessToken(user, session);

    AuthResponse response =
        AuthResponse.builder()
            .accessToken(accessToken)
            .expiresIn(jwtService.getAccessTokenExpirySeconds())
            .user(userService.toDto(user))
            .refreshToken(refreshToken)
            .build();

    return new AuthResult(response, refreshToken);
  }
}
