package fr.pedalons.repository.auth;

import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * What a request needs of the session its access token names (docs/LEDGER_*.md API-268): that it is
 * still live, whether it was opened by an application or a device ({@code deviceClient}), the alias
 * it is bound to ({@code aliasId}, docs/LEDGER_*.md API-269), null for the main site's, the scopes
 * an application's session holds ({@code scope}, space separated; null reads as every scope,
 * docs/LEDGER_*.md API-270), and what says when its person signed in ({@code authTime}, {@code
 * createdAt}, docs/LEDGER_*.md API-275).
 */
public record LiveSession(
    Long id,
    @Nullable String deviceClient,
    @Nullable Long aliasId,
    @Nullable String scope,
    @Nullable Instant authTime,
    Instant createdAt) {

  /**
   * When the person signed in, the one place it is decided (docs/LEDGER_*.md API-275): {@code
   * authTime}; else, for a session of the site or the app, {@code createdAt}, which is that time
   * since a renewal keeps the row (rows older than the column, and those the previous release opens
   * during a rolling update); else unknown.
   */
  public @Nullable Instant signInTime() {
    if (authTime != null) {
      return authTime;
    }
    return deviceClient == null && aliasId == null ? createdAt : null;
  }
}
