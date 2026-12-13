package fr.pedalons.service.oauth;

import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.jboss.logging.Logger;

/**
 * The only place an application is deleted (docs/LEDGER_*.md API-201): the client, then the
 * accesses and codes it opened, in that order and in the caller's transaction. Never called by a
 * resource, so it carries no access annotation.
 */
@ApplicationScoped
public class OAuthClientDeletion {

  private static final Logger LOG = Logger.getLogger(OAuthClientDeletion.class);

  @Inject OAuthClientRepository oauthClientRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;

  /** Deletes the client, then ends what it opened — in that order: it waits on FOR SHARE readers. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void delete(OAuthClient client) {
    String clientId = client.getClientId();
    Long userId = client.getUser().getId();
    // Bulk, so it runs now and not at flush: the next two statements must follow it.
    oauthClientRepository.delete("id", client.getId());
    int sessions =
        authSessionRepository.revokeOAuthClient(AuthSession.OAUTH_CLIENT_PREFIX + clientId);
    long codes = authorizationCodeRepository.deleteByClientId(clientId);
    LOG.infov(
        "OAuth client {0} of user {1} deleted: {2} accesses revoked, {3} codes deleted",
        clientId, userId, sessions, codes);
  }

  @Transactional(Transactional.TxType.MANDATORY)
  public void deleteAllOwnedBy(Long userId) {
    oauthClientRepository.findByUser(userId).forEach(this::delete);
  }
}
