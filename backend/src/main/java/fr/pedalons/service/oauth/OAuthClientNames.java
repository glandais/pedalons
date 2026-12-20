package fr.pedalons.service.oauth;

import fr.pedalons.enums.OAuthClientKind;
import fr.pedalons.repository.auth.OAuthClientRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * The name shown for an application, one logic for every list (docs/LEDGER_*.md API-307): the
 * constant of a built-in client, else the name its owner declared (one query for the whole page),
 * else the client_id, which an application deleted and not swept yet keeps.
 */
@ApplicationScoped
public class OAuthClientNames {

  @Inject OAuthClientRepository oauthClientRepository;

  /** An entry for every id given. */
  public Map<String, String> names(Long domainId, Collection<String> clientIds) {
    return names(domainId, clientIds, Map.of());
  }

  /**
   * An entry for every id given. {@code sessionNames} maps a client_id to the name read in its
   * metadata document, kept on its sessions (docs/LEDGER_*.md API-306): a document is read once, at
   * the authorization, never to name an application in a list. An application described by a
   * document with no name known falls back to its host.
   */
  public Map<String, String> names(
      Long domainId, Collection<String> clientIds, Map<String, String> sessionNames) {
    Map<String, String> names = new HashMap<>();
    Set<String> declared = new java.util.HashSet<>();
    for (String id : clientIds) {
      if (BuiltinOAuthClients.isBuiltin(id)) {
        names.put(id, BuiltinOAuthClients.MCP_NAME);
      } else if (ClientMetadataDocuments.looksLikeDocument(id)) {
        String name = sessionNames.get(id);
        String host = ClientMetadataDocuments.hostOf(id);
        names.put(id, name != null ? name : host != null ? host : id);
      } else if (id.indexOf(':') < 0) {
        declared.add(id);
      }
    }
    Map<String, String> registered = oauthClientRepository.namesByClientId(domainId, declared);
    for (String id : clientIds) {
      names.computeIfAbsent(id, k -> registered.getOrDefault(k, k));
    }
    return names;
  }

  public static OAuthClientKind kindOf(String clientId) {
    if (BuiltinOAuthClients.isBuiltin(clientId)) {
      return OAuthClientKind.BUILTIN;
    }
    return clientId.startsWith("https://")
        ? OAuthClientKind.METADATA_DOCUMENT
        : OAuthClientKind.REGISTERED;
  }
}
