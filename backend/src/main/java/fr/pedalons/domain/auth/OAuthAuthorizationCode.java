package fr.pedalons.domain.auth;

import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

/**
 * An authorization code of the OAuth 2.0 authorization code flow (RFC 6749 §4.1), bound to the
 * PKCE challenge (RFC 7636) the application sent with its request — docs/LEDGER_*.md API-199.
 * Single use and short-lived: the exchange deletes it, whatever its outcome.
 */
@Setter
@Getter
@Entity
@Table(name = "oauth_authorization_codes")
@NoArgsConstructor
public class OAuthAuthorizationCode {

  @Id @Tsid private Long id;

  /** SHA-256 hash of the code handed to the application through the redirection. */
  @Column(name = "code_hash", nullable = false, unique = true, length = 100)
  private String codeHash;

  /** The registered client's public client_id (oauth_clients.client_id). */
  @Column(name = "client_id", nullable = false, length = 300)
  private String clientId;

  /** Where the code was sent: the exchange must repeat it exactly (RFC 6749 §4.1.3). */
  @Column(name = "redirect_uri", nullable = false, length = 2000)
  private String redirectUri;

  /** {@code BASE64URL(SHA-256(code_verifier))}: only who sent the request can redeem the code. */
  @Column(name = "code_challenge", nullable = false, length = 100)
  private String codeChallenge;

  /**
   * The closed set of scopes granted, always written for a declared application (docs/LEDGER_*.md
   * API-270; API-268 kept it only with {@code openid}); null for the internal clients of the
   * central sign-in. Copied to the session at the exchange.
   */
  @Column(name = "scope", length = 100)
  private @Nullable String scope;

  /**
   * The name read in the application's metadata document when the authorization was approved,
   * carried to the session the exchange opens (docs/LEDGER_*.md API-306); null for any other client.
   */
  @Column(name = "client_name", length = 60)
  private @Nullable String clientName;

  /** The {@code resource} (RFC 8707) the application sent, if any (docs/LEDGER_*.md API-305). */
  @Column(name = "resource", length = 300)
  private @Nullable String resource;

  /** The {@code nonce} the application sent, copied into the id_token (docs/LEDGER_*.md API-268). */
  @Column(name = "nonce", length = 500)
  private @Nullable String nonce;

  /**
   * When the member who approved had signed in, for the {@code auth_time} of the id_token and of the
   * session the exchange opens (docs/LEDGER_*.md API-275); null when unknown.
   */
  @Column(name = "auth_time")
  private @Nullable Instant authTime;

  @Column(name = "domain_id", nullable = false)
  private Long domainId;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  private User user;

  @Column(name = "expires_at", nullable = false)
  private Instant expiresAt;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  public OAuthAuthorizationCode(
      String codeHash,
      String clientId,
      String redirectUri,
      String codeChallenge,
      Long domainId,
      User user,
      Instant expiresAt) {
    this.codeHash = codeHash;
    this.clientId = clientId;
    this.redirectUri = redirectUri;
    this.codeChallenge = codeChallenge;
    this.domainId = domainId;
    this.user = user;
    this.expiresAt = expiresAt;
  }

  public boolean isValid() {
    return expiresAt.isAfter(Instant.now());
  }
}
