package fr.pedalons.service.oauth;

import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.enums.OAuthClientKind;
import fr.pedalons.repository.auth.OAuthClientRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * Finds the client an OAuth request names (docs/LEDGER_*.md API-307): a built-in one, else a
 * declared one of the domain. A {@code client_id} holding a colon is an internal client's and never
 * a row of the table: {@code alias:<tsid>}, whose codes share {@code oauth_authorization_codes}, is
 * never resolved here, so the public token endpoint cannot be given one.
 */
@ApplicationScoped
public class OAuthClientResolver {

  /**
   * A client, whatever it is. {@code registeredId} is the id of its row when it is declared by a
   * member, the only kind that has a remembered consent.
   */
  public record ResolvedClient(
      OAuthClientKind kind,
      String clientId,
      String name,
      List<String> redirectUris,
      @Nullable Long registeredId) {
    public boolean isRegistered() {
      return registeredId != null;
    }
  }

  @Inject OAuthClientRepository oauthClientRepository;

  /**
   * For {@code GET} and {@code POST /api/oauth/authorize}.
   *
   * @param lock read a declared client with a shared lock ({@code FOR SHARE}), for a write
   */
  public Optional<ResolvedClient> resolve(Long domainId, String clientId, boolean lock) {
    Optional<ResolvedClient> builtin = BuiltinOAuthClients.find(clientId);
    if (builtin.isPresent()) {
      return builtin;
    }
    if (clientId.indexOf(':') >= 0) {
      return Optional.empty();
    }
    Optional<OAuthClient> found =
        lock
            ? oauthClientRepository.findByClientIdForShare(domainId, clientId)
            : oauthClientRepository.findByClientId(domainId, clientId);
    return found.map(c ->
        new ResolvedClient(
            OAuthClientKind.REGISTERED,
            c.getClientId(),
            c.getName(),
            c.getRedirectUris(),
            c.getId()));
  }
}
