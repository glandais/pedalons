package fr.pedalons.repository.auth;

import org.jspecify.annotations.Nullable;

/**
 * What a request needs of the session its access token names (docs/LEDGER_*.md API-268): that it is
 * still live, whether it was opened by an application or a device ({@code deviceClient}), the alias
 * it is bound to ({@code aliasId}, docs/LEDGER_*.md API-269), null for the main site's, and the
 * scopes an application's session holds ({@code scope}, space separated; null reads as every scope,
 * docs/LEDGER_*.md API-270).
 */
public record LiveSession(
    Long id, @Nullable String deviceClient, @Nullable Long aliasId, @Nullable String scope) {}
