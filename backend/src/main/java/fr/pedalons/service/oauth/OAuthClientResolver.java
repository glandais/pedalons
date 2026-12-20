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
      @Nullable Long registeredId,
      @Nullable String documentHost) {
    public boolean isRegistered() {
      return registeredId != null;
    }
  }

  @Inject OAuthClientRepository oauthClientRepository;
  @Inject ClientMetadataDocuments clientMetadataDocuments;

  /**
   * For {@code GET} and {@code POST /api/oauth/authorize}: the only place a metadata document is
   * read (docs/LEDGER_*.md API-306), for a signed-in member.
   *
   * @param lock read a declared client with a shared lock ({@code FOR SHARE}), for a write
   */
  public Optional<ResolvedClient> forAuthorization(
      Long domainId, String clientId, boolean lock, @Nullable Long userId) {
    Optional<ResolvedClient> builtin = BuiltinOAuthClients.find(clientId);
    if (builtin.isPresent()) {
      return builtin;
    }
    if (ClientMetadataDocuments.looksLikeDocument(clientId)) {
      if (!clientMetadataDocuments.isEnabled() || userId == null) {
        return Optional.empty();
      }
      return clientMetadataDocuments
          .resolve(clientId, domainId, userId)
          .map(m ->
              new ResolvedClient(
                  OAuthClientKind.METADATA_DOCUMENT,
                  m.clientId(),
                  m.name(),
                  m.redirectUris(),
                  null,
                  m.host()));
    }
    return declared(domainId, clientId, lock);
  }

  /**
   * For the exchange and the renewal, which are anonymous: never reads a document, so the token
   * endpoint cannot be made to fetch an address. A client described by a document is only checked
   * for the form of its id and the list of blocked hosts; the code was validated against the
   * document when it was issued, and the session holds the client_id (docs/LEDGER_*.md API-306).
   * Its return addresses are not checked again, and it takes no lock: it is in no table.
   */
  public Optional<ResolvedClient> forToken(Long domainId, String clientId, boolean lock) {
    Optional<ResolvedClient> builtin = BuiltinOAuthClients.find(clientId);
    if (builtin.isPresent()) {
      return builtin;
    }
    if (ClientMetadataDocuments.looksLikeDocument(clientId)) {
      if (!clientMetadataDocuments.isEnabled()
          || clientMetadataDocuments.parseClientId(clientId).isEmpty()) {
        return Optional.empty();
      }
      return Optional.of(
          new ResolvedClient(
              OAuthClientKind.METADATA_DOCUMENT,
              clientId,
              clientId,
              List.of(),
              null,
              ClientMetadataDocuments.hostOf(clientId)));
    }
    return declared(domainId, clientId, lock);
  }

  private Optional<ResolvedClient> declared(Long domainId, String clientId, boolean lock) {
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
            c.getId(),
            null));
  }
}
