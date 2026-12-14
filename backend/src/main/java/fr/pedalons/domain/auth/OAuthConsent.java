package fr.pedalons.domain.auth;

import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.hibernate.type.SqlTypes;

/**
 * What a member accepted from an application on a screen that listed its scopes (docs/LEDGER_*.md
 * API-270): one row per person and per declared application, the union of everything accepted. It
 * decides whether the consent screen comes back; it opens nothing by itself. Deleted for good,
 * with the person, the application, or any withdrawal the person makes.
 *
 * <p>The unique constraint and the cascades mirror {@code V125}: the tests build the schema from
 * the entities, and {@code OAuthConsentRepository#recordUnion} needs the first, the bulk deletion
 * of a client the second.
 */
@Setter
@Getter
@Entity
@Table(
    name = "oauth_consents",
    uniqueConstraints = {@UniqueConstraint(columnNames = {"user_id", "oauth_client_id"})})
@NoArgsConstructor
public class OAuthConsent {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private User user;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "oauth_client_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private OAuthClient client;

  /** Protocol values, a closed set, the union of what was accepted; replace the list, never mutate it. */
  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "scopes", nullable = false, columnDefinition = "text[]")
  private List<String> scopes;

  /**
   * The part of {@link #scopes} accepted on a screen that said it would be remembered (an https
   * return address that is not this machine): only these let a code out without a screen.
   */
  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "silent_scopes", nullable = false, columnDefinition = "text[]")
  private List<String> silentScopes = new java.util.ArrayList<>();

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  @Column(name = "last_used_at", nullable = false)
  private Instant lastUsedAt = Instant.now();
}
