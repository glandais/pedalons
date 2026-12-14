package fr.pedalons.repository.auth;

import org.jspecify.annotations.Nullable;

/**
 * What a request needs of the session its access token names (docs/LEDGER_*.md API-268): that it is
 * still live, whether it was opened by an application or a device ({@code deviceClient}), and the
 * alias it is bound to ({@code aliasId}, docs/LEDGER_*.md API-269), null for the main site's.
 */
public record LiveSession(Long id, @Nullable String deviceClient, @Nullable Long aliasId) {}
