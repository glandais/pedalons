package fr.pedalons.enums;

/** The kind of a registered return address (docs/LEDGER_*.md API-201, RFC 8252). */
public enum OAuthRedirectKind {
  /** {@code https://…}: compared exactly. */
  HTTPS,
  /** {@code http://127.0.0.1} or {@code http://[::1]}: any port accepted at authorization. */
  LOOPBACK,
  /** A private scheme named after a reversed domain, such as {@code com.example.app:/cb}. */
  PRIVATE_SCHEME
}
