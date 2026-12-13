package fr.pedalons.util;

import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.service.oauth.OAuthClientIds;
import fr.pedalons.service.oauth.OAuthRedirectUris;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.Arrays;

/**
 * Declares an application for a test (docs/LEDGER_*.md API-201): persisted directly, without the
 * per-account cap and without the content filter.
 */
@ApplicationScoped
public class TestOAuthClients {

  @Inject OAuthClientRepository oauthClientRepository;

  @Transactional
  public OAuthClient declare(User owner, String name, String... redirectUris) {
    OAuthClient client = new OAuthClient();
    client.setDomain(owner.getDomain());
    client.setUser(owner);
    client.setClientId(OAuthClientIds.generate());
    client.setName(name);
    client.setRedirectUris(OAuthRedirectUris.normalizeAll(Arrays.asList(redirectUris)));
    Instant now = Instant.now();
    client.setCreatedAt(now);
    client.setUpdatedAt(now);
    oauthClientRepository.persist(client);
    return client;
  }
}
