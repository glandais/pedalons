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

  public void sendOtpEmail(String email, String code) {
    String appName = domainResolver.getEffectiveName();
    emailService.sendEmail(
        email,
        EmailService.OTP,
        languageResolver.getLanguage(),
        Map.of("appName", appName, "code", code));
  }

  /** As {@link #sendVerificationEmail}, {@code returnSite} the same hint. */
  public void sendPasswordResetEmail(String email, String token, @Nullable String returnSite) {
    ResolvedSite site = domainResolver.getResolvedSite();
    String appName = site.effectiveName();
    // The page is on the main site, whatever site asked (docs/LEDGER_*.md API-269).
    String resetUrl =
        Issuers.of(site.domain()) + "/reset-password?token=" + token + siteHint(returnSite);
    emailService.sendEmail(
        email,
        EmailService.PASSWORD_RESET,
        languageResolver.getLanguage(),
        Map.of("appName", appName, "resetUrl", resetUrl));
  }

  private static String siteHint(@Nullable String returnSite) {
    return returnSite == null
        ? ""
        : "&site=" + URLEncoder.encode(returnSite, StandardCharsets.UTF_8);
  }
}
