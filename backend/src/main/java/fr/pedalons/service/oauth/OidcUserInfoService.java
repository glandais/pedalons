package fr.pedalons.service.oauth;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.oauth.OidcUserInfoResponse;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.platform.DomainRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.security.CallerSession;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jspecify.annotations.Nullable;

/**
 * The UserInfo endpoint (OpenID Connect Core §5.3): the caller's own identity claims, by scope —
 * {@code sub} with openid, the profile claims with profile, the address with email (docs/LEDGER_*.md
 * API-268, API-270). A subset of {@code /api/users/me}: never the
 * platform role, the connected services, the quota or the internal id.
 */
@ApplicationScoped
public class OidcUserInfoService {

  @Inject PedalonsQueryContext pedalonsQueryContext;
  @Inject CallerSession callerSession;
  @Inject DomainRepository domainRepository;

  @Logged
  public OidcUserInfoResponse userInfo() {
    User user = pedalonsQueryContext.getUser();
    // A caller that is not an application (the site, the app) holds every scope.
    boolean profile = callerSession.allows(OAuthScope.PROFILE);
    boolean email = callerSession.allows(OAuthScope.EMAIL);
    return new OidcUserInfoResponse(
        TsidUtils.toString(user.getId()),
        profile ? user.getDisplayName() : null,
        email ? user.getEmail() : null,
        email ? user.isEmailVerified() : null,
        profile ? pictureOf(user) : null,
        profile ? user.getLanguage() : null,
        profile ? user.getTimezone() : null);
  }

  /** The avatar is stored as a path of the site; a client outside it needs the absolute URL. */
  private @Nullable String pictureOf(User user) {
    String avatarUrl = user.getAvatarUrl();
    if (avatarUrl == null || avatarUrl.isBlank()) {
      return null;
    }
    if (!avatarUrl.startsWith("/")) {
      return avatarUrl;
    }
    // The domain of the account, not of the host: a token of a Garmin comes from no known host.
    Domain domain =
        domainRepository.findActiveById(user.getDomain().getId()).orElse(user.getDomain());
    return Issuers.of(domain) + avatarUrl;
  }
}
