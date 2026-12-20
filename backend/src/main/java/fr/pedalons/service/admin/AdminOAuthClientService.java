package fr.pedalons.service.admin;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.dto.admin.AdminOAuthClientDto;
import fr.pedalons.dto.admin.AdminUnregisteredOAuthClientDto;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.repository.platform.DomainRepository;
import fr.pedalons.service.oauth.ClientMetadataDocuments;
import fr.pedalons.service.oauth.OAuthClientDeletion;
import fr.pedalons.service.oauth.OAuthClientNames;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Admin;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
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
  @Inject OAuthClientNames oauthClientNames;
  @Inject DomainRepository domainRepository;
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;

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

  /**
   * The applications in no table (the built-in ones, and those read from a document) holding a live
   * access, per domain (docs/LEDGER_*.md API-307): they have no owner, so nothing but their accesses
   * can be cut.
   */
  @Admin
  @Transactional
  public PedalonsPage<AdminUnregisteredOAuthClientDto> listUnregistered(
      @Nullable String domainId, int page, int size) {
    Long domain = domainId == null || domainId.isBlank() ? null : toId(domainId);
    int safeSize = Math.max(1, Math.min(size, 100));
    int safePage = Math.max(0, page);
    List<Object[]> rows = authSessionRepository.liveUnregisteredClients(domain, safePage, safeSize);
    long total = authSessionRepository.countLiveUnregisteredClients(domain);
    // One name lookup and one domain lookup per domain of the page, never per row.
    Map<Long, Domain> domains = new HashMap<>();
    List<AdminUnregisteredOAuthClientDto> items = new ArrayList<>();
    for (Object[] row : rows) {
      String clientId = ((String) row[0]).substring(AuthSession.OAUTH_CLIENT_PREFIX.length());
      Long rowDomain = ((Number) row[1]).longValue();
      Domain d = domains.computeIfAbsent(rowDomain, id -> domainRepository.findById(id));
      Instant lastUsed = row[3] instanceof java.sql.Timestamp t ? t.toInstant() : (Instant) row[3];
      items.add(
          new AdminUnregisteredOAuthClientDto(
              clientId,
              oauthClientNames
                  .names(
                      rowDomain,
                      List.of(clientId),
                      row[4] == null ? Map.of() : Map.of(clientId, (String) row[4]))
                  .get(clientId),
              OAuthClientNames.kindOf(clientId),
              ClientMetadataDocuments.looksLikeDocument(clientId)
                  ? ClientMetadataDocuments.hostOf(clientId)
                  : null,
              TsidUtils.toString(rowDomain),
              d.getDomain(),
              ((Number) row[2]).longValue(),
              lastUsed));
    }
    return new PedalonsPage<>(items, total);
  }

  /**
   * Cuts every access to an application in no table, in one domain, and deletes its pending codes. A
   * client_id with no colon is a declared application's: it goes through its deletion instead.
   */
  @Admin
  @Transactional
  public void revokeUnregistered(String domainId, String clientId) {
    Long domain = toId(domainId);
    String id = clientId.trim();
    if (id.indexOf(':') < 0) {
      throw new NotFoundException();
    }
    int sessions =
        authSessionRepository.revokeOAuthClientInDomain(
            domain, AuthSession.OAUTH_CLIENT_PREFIX + id);
    long codes = authorizationCodeRepository.deleteByClientIdInDomain(domain, id);
    LOG.infov(
        "OAuth client {0} cut in domain {1} by platform admin {2}: {3} accesses revoked, {4} codes"
            + " deleted",
        id, domain, pedalonsContext.getUserId(), sessions, codes);
  }

  private static Long toId(String tsid) {
    try {
      return TsidUtils.toLong(tsid);
    } catch (IllegalArgumentException e) {
      throw new NotFoundException();
    }
  }
}
