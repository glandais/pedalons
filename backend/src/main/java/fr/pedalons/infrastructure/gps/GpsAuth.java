package fr.pedalons.infrastructure.gps;

/**
 * How a request to a GPS service is authorised: a bearer token. The route calls of the clients take
 * one, so that they need neither the request's domain nor the connection: the caller
 * — an endpoint or the background synchronisation (docs/LEDGER_*.md API-120) — resolves it.
 *
 * <p>{@code toString} never prints a token: these values end up in log lines and mock failures.
 */
public sealed interface GpsAuth {

  /** The {@code Authorization} header. */
  String authorizationHeader();

  /** OAuth 2.0. */
  record Bearer(String accessToken) implements GpsAuth {
    @Override
    public String authorizationHeader() {
      return "Bearer " + accessToken;
    }

    @Override
    public String toString() {
      return "Bearer[***]";
    }
  }
}
