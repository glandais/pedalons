package fr.pedalons.service.oauth;

import fr.pedalons.enums.OAuthClientKind;
import java.util.List;
import java.util.Optional;

/**
 * The OAuth clients of the platform itself, known to the code and in no table (docs/LEDGER_*.md
 * API-307): the local MCP package ({@code npx @glandais/pedalons-mcp}) has no owner, and the table
 * of declared applications demands a member and caps them at ten per account. Their {@code
 * client_id} holds a colon, the form reserved to internal clients (docs/LEDGER_*.md API-269):
 * {@code TokenClaims.isReservedClientId} refuses it to a declared application, and the sweeps
 * leave their sessions and codes alone. The name is a constant of the code and never goes through
 * the checks a declared name does.
 */
public final class BuiltinOAuthClients {

  public static final String MCP_CLIENT_ID = "pedalons:mcp";
  public static final String MCP_NAME = "Pédalons MCP";

  /** Loopback only, the port free (RFC 8252 §7.3): the package listens on a port it picks. */
  public static final List<String> MCP_REDIRECT_URIS =
      List.of("http://127.0.0.1/callback", "http://[::1]/callback");

  private BuiltinOAuthClients() {}

  /** Exact and case-sensitive, like every client_id. */
  public static Optional<OAuthClientResolver.ResolvedClient> find(String clientId) {
    if (MCP_CLIENT_ID.equals(clientId)) {
      return Optional.of(
          new OAuthClientResolver.ResolvedClient(
              OAuthClientKind.BUILTIN, MCP_CLIENT_ID, MCP_NAME, MCP_REDIRECT_URIS, null, null));
    }
    return Optional.empty();
  }

  public static boolean isBuiltin(String clientId) {
    return MCP_CLIENT_ID.equals(clientId);
  }
}
