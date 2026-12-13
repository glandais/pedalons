package fr.pedalons.service.admin;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.dto.admin.AdminOAuthClientDto;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.service.oauth.OAuthClientDeletion;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Admin;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.Map;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * The platform admin's view of the declared OAuth applications, every domain at once, and the
 * moderation of an abusive one: deleting it ends every access it opened (docs/LEDGER_*.md API-201).
 * The owner is not told.
 */
@ApplicationScoped
public class AdminOAuthClientService {

  private static final Logger LOG = Logger.getLogger(AdminOAuthClientService.class);

  @Inject OAuthClientRepository oauthClientRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject OAuthClientDeletion oauthClientDeletion;
  @Inject PedalonsQueryContext pedalonsContext;

  @Admin
  @Transactional
  public PedalonsPage<AdminOAuthClientDto> list(
      @Nullable String domainId, @Nullable String search, int page, int size) {
    Long domain = domainId == null || domainId.isBlank() ? null : toId(domainId);
    int safeSize = Math.max(1, Math.min(size, 100));
    int safePage = Math.max(0, page);
    List<OAuthClient> clients = oauthClientRepository.search(domain, search, safePage, safeSize);
    long total = oauthClientRepository.countSearch(domain, search);
    Map<String, Long> members =
        authSessionRepository.countLiveMembersByDeviceClient(
            clients.stream().map(c -> AuthSession.OAUTH_CLIENT_PREFIX + c.getClientId()).toList());
    return new PedalonsPage<>(
        clients.stream()
            .map(c ->
                AdminOAuthClientDto.from(
                    c, members.getOrDefault(AuthSession.OAUTH_CLIENT_PREFIX + c.getClientId(), 0L)))
            .toList(),
        total);
  }

  @Admin
  @Transactional
  public void delete(String oauthClientId) {
    OAuthClient client =
        oauthClientRepository
            .findByIdOptional(toId(oauthClientId))
            .orElseThrow(NotFoundException::new);
    LOG.infov(
        "OAuth client {0} deleted by platform admin {1}",
        client.getClientId(), pedalonsContext.getUserId());
    oauthClientDeletion.delete(client);
  }

  private static Long toId(String tsid) {
    try {
      return TsidUtils.toLong(tsid);
    } catch (IllegalArgumentException e) {
      throw new NotFoundException();
    }
  }
}
