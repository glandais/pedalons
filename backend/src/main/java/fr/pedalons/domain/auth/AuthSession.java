package fr.pedalons.domain.auth;

import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

@Setter
@Getter
@Entity
@Table(name = "auth_sessions")
@NoArgsConstructor
public class AuthSession {

  /**
   * Prefix of {@link #deviceClient} for a session an external application opened through OAuth
   * ({@code oauth:<client_id>}, docs/LEDGER_*.md API-199) — a paired device never carries it.
   */
  public static final String OAUTH_CLIENT_PREFIX = "oauth:";

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  private User user;

  @Column(name = "refresh_token_hash", nullable = false, length = 100)
  private String refreshTokenHash;

  /**
   * The token this session held before its last refresh, still honoured for a short grace so that
   * refreshes already in flight (other tabs, the SSR, an app resuming) do not end the session.
   * Presented after that grace, the response carrying its successor was lost: it rotates again,
   * and stays the previous token (docs/LEDGER_*.md SEC-27, API-94).
   */
  @Column(name = "previous_refresh_token_hash", length = 100)
  private @Nullable String previousRefreshTokenHash;

  /** When the refresh token was last rotated — the start of the previous token's grace. */
  @Column(name = "rotated_at")
  private @Nullable Instant rotatedAt;

  @Column(name = "expires_at", nullable = false)
  private Instant expiresAt;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  /**
   * When the person proved who they are to open this session (docs/LEDGER_*.md API-275): a sign-in
   * of the site or the app, or for an application's session the one behind its authorization. A
   * renewal never changes it. Null for a paired device, a team domain's session and the rows older
   * than the column; read it through {@code LiveSession#signInTime()}.
   */
  @Column(name = "auth_time")
  private @Nullable Instant authTime;

  @Column(name = "last_used_at")
  private @Nullable Instant lastUsedAt;

  @Column(name = "user_agent", length = 500)
  private @Nullable String userAgent;

  @Column(name = "ip_address", length = 45)
  private @Nullable String ipAddress;

  /**
   * The {@code clientId} of the device whose pairing opened this session ({@code karoo},
   * {@code garmin}…), null for the site and the app. What lists paired devices (docs/LEDGER_*.md
   * API-64) — never parse {@link #userAgent} for it.
   */
  @Column(name = "device_client", length = 300)
  private @Nullable String deviceClient;

  /**
   * The alias whose central sign-in opened this session (docs/LEDGER_*.md API-269); refreshed there
   * only. Null for the main site, the app, devices and applications.
   */
  @Column(name = "alias_id")
  private @Nullable Long aliasId;

  /**
   * The scopes an application's session holds (docs/LEDGER_*.md API-270), the closed set the
   * authorization granted, space separated; null reads as every scope (a session opened before the
   * scopes existed). Ignored for any session that is not an application's.
   */
  @Column(name = "scope", length = 100)
  private @Nullable String scope;

  /**
   * The name of an application described by a metadata document, as read when the member approved
   * it (docs/LEDGER_*.md API-306); null for any other session.
   */
  @Column(name = "client_name", length = 60)
  private @Nullable String clientName;

  /**
   * The resource (RFC 8707) the application asked for, named in the {@code aud} of every access
   * token of the session (docs/LEDGER_*.md API-305). Ignored for any session that is not an
   * application's.
   */
  @Column(name = "resource", length = 300)
  private @Nullable String resource;

  @Column(name = "revoked", nullable = false)
  private boolean revoked = false;

  @Column(name = "revoked_at")
  private @Nullable Instant revokedAt;

  public AuthSession(User user, String refreshTokenHash, Instant expiresAt) {
    this.user = user;
    this.refreshTokenHash = refreshTokenHash;
    this.expiresAt = expiresAt;
  }

  /** Whether an external application opened this session through OAuth. */
  public boolean isOAuthApplication() {
    return deviceClient != null && deviceClient.startsWith(OAUTH_CLIENT_PREFIX);
  }

  /**
   * Whether an external application or a paired device holds this session, rather than the site or
   * the app (docs/LEDGER_*.md API-203).
   */
  public boolean isDelegated() {
    return deviceClient != null;
  }

  public void revoke() {
    this.revoked = true;
    this.revokedAt = Instant.now();
  }

  public boolean isValid() {
    return !revoked && expiresAt.isAfter(Instant.now());
  }
}
