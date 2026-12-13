package fr.pedalons.domain.auth;

import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * An application a member declared for the OAuth flow (docs/LEDGER_*.md API-201). Its {@code
 * clientId} is generated, public, never reused; an access it opened is the session whose {@code
 * deviceClient} is {@code oauth:<clientId>}. Deleted for good, and only through
 * OAuthClientDeletion, which ends those accesses and codes with it.
 */
@Setter
@Getter
@Entity
@Table(name = "oauth_clients")
@NoArgsConstructor
public class OAuthClient {

  public static final int MAX_PER_USER = 10;
  public static final int MAX_REDIRECT_URIS = 5;
  public static final int MAX_NAME_LENGTH = 60;

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "domain_id", nullable = false)
  private Domain domain;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  private User user;

  @Column(name = "client_id", nullable = false, unique = true, length = 40)
  private String clientId;

  @Column(name = "name", nullable = false, length = 60)
  private String name;

  /** Normalized (OAuthRedirectUris.normalize); replace the list, never mutate it in place. */
  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "redirect_uris", nullable = false, columnDefinition = "text[]")
  private List<String> redirectUris;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();
}
