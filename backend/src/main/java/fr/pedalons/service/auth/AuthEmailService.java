package fr.pedalons.service.auth;

import fr.pedalons.infrastructure.email.EmailService;
import fr.pedalons.infrastructure.i18n.LanguageResolver;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.ResolvedSite;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * Auth emails are always sent from the request that triggered them, so the recipient's language
 * comes from that request — these users have no account language to read (registration, OTP and
 * password reset all happen before or without a session).
 */
@ApplicationScoped
public class AuthEmailService {

  @Inject EmailService emailService;

  @Inject DomainResolver domainResolver;

  @Inject LanguageResolver languageResolver;

  @Inject AuthMailSender mailSender;

  /**
   * @param returnSite the {@code alias:<tsid>} of the team site the sign-up was asked from, if any:
   *     put on the link as {@code site=}, so that its page can offer that site again even once the
   *     token is dead and purged (docs/LEDGER_*.md API-291). Never the path: it may hold a secret.
   */
  public void sendVerificationEmail(
      String email, String displayName, String token, @Nullable String returnSite) {
    ResolvedSite site = domainResolver.getResolvedSite();
    String appName = site.effectiveName();
    // The page is on the main site, whatever site asked (docs/LEDGER_*.md API-269).
    String verifyUrl =
        Issuers.of(site.domain()) + "/verify-email?token=" + token + siteHint(returnSite);
    emailService.sendEmail(
        email,
        EmailService.EMAIL_VERIFICATION,
        languageResolver.getLanguage(),
        Map.of("displayName", displayName, "appName", appName, "verifyUrl", verifyUrl));
  }

  /**
   * Tells the holder of an address that it already has an account, where a free address gets {@link
   * #sendVerificationEmail}. Sent within the request like it, so that the two take the same time,
   * and without the name typed on the form: anyone could have a member mailed a text of theirs
   * (docs/LEDGER_*.md SEC-64).
   */
  public void sendAccountExistsEmail(String email) {
    ResolvedSite site = domainResolver.getResolvedSite();
    String mainSite = Issuers.of(site.domain());
    emailService.sendEmail(
        email,
        EmailService.ACCOUNT_EXISTS,
        languageResolver.getLanguage(),
        Map.of(
            "appName",
            site.effectiveName(),
            "loginUrl",
            mainSite + "/login",
            "forgotUrl",
            mainSite + "/forgot-password"));
  }

  /**
   * Returns before the mail leaves, like {@link #sendPasswordResetEmail}: see {@link
   * AuthMailSender}. The site and the language belong to the request, hence read here.
   */
  public void sendOtpEmail(String email, String code) {
    String appName = domainResolver.getEffectiveName();
    String language = languageResolver.getLanguage();
    mailSender.send(
        "OTP email to email=%s domain=%d".formatted(email, domainResolver.getDomainId()),
        () ->
            emailService.sendEmail(
                email, EmailService.OTP, language, Map.of("appName", appName, "code", code)));
  }

  /**
   * As {@link #sendVerificationEmail}, {@code returnSite} the same hint, but returns before the
   * mail leaves.
   */
  public void sendPasswordResetEmail(String email, String token, @Nullable String returnSite) {
    ResolvedSite site = domainResolver.getResolvedSite();
    String appName = site.effectiveName();
    // The page is on the main site, whatever site asked (docs/LEDGER_*.md API-269).
    String resetUrl =
        Issuers.of(site.domain()) + "/reset-password?token=" + token + siteHint(returnSite);
    String language = languageResolver.getLanguage();
    mailSender.send(
        "password reset email to email=%s domain=%d".formatted(email, site.domain().getId()),
        () ->
            emailService.sendEmail(
                email,
                EmailService.PASSWORD_RESET,
                language,
                Map.of("appName", appName, "resetUrl", resetUrl)));
  }

  private static String siteHint(@Nullable String returnSite) {
    return returnSite == null
        ? ""
        : "&site=" + URLEncoder.encode(returnSite, StandardCharsets.UTF_8);
  }
}
