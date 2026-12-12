package fr.pedalons.service.oauth;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.oauth.OidcUserInfoResponse;
import fr.pedalons.repository.platform.DomainRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jspecify.annotations.Nullable;

/**
 * The UserInfo endpoint (OpenID Connect Core §5.3): the caller's own identity claims, all of them
 * whatever scope was asked (docs/LEDGER_*.md API-268). A subset of {@code /api/users/me}: never the
 * platform role, the connected services, the quota or the internal id.
 */
@ApplicationScoped
public class OidcUserInfoService {

  @Inject PedalonsQueryContext pedalonsQueryContext;
  @Inject DomainRepository domainRepository;

  @Logged
  public OidcUserInfoResponse userInfo() {
    User user = pedalonsQueryContext.getUser();
    return new OidcUserInfoResponse(
        TsidUtils.toString(user.getId()),
        user.getDisplayName(),
        user.getEmail(),
        user.isEmailVerified(),
        pictureOf(user),
        user.getLanguage(),
        user.getTimezone());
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
