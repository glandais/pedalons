package fr.pedalons.api.auth;

import org.jspecify.annotations.Nullable;

/** The client address the auth resources record on a session (the first hop, else the real IP). */
final class ClientIps {

  private ClientIps() {}

  static String of(@Nullable String forwardedFor, @Nullable String realIp) {
    if (forwardedFor != null && !forwardedFor.isBlank()) {
      return forwardedFor.split(",")[0].trim();
    }
    if (realIp != null && !realIp.isBlank()) {
      return realIp;
    }
    return "unknown";
  }
}
