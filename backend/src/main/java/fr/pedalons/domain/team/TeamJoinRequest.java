package fr.pedalons.domain.team;

import fr.pedalons.domain.user.User;
import fr.pedalons.enums.JoinRequestStatus;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.jspecify.annotations.Nullable;

/**
 * A person asking to join a visible team that is not open to free joining (docs/LEDGER_*.md
 * API-341). One pending per team and person: the team row lock serialises the writes, and the
 * partial index of the migration is the net.
 *
 * <p>Not a {@code BaseEntity}: it is short-lived. The message is erased as soon as the request is
 * closed.
 */
@Getter
@Entity
@Table(
    name = "team_join_requests",
    indexes = {
      @Index(name = "idx_team_join_requests_team", columnList = "team_id, status, created_at"),
      @Index(name = "idx_team_join_requests_user", columnList = "user_id, created_at")
    })
@NoArgsConstructor
public class TeamJoinRequest {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "team_id", nullable = false)
  private Team team;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  private User user;

  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, length = 20)
  private JoinRequestStatus status = JoinRequestStatus.PENDING;

  @Column(name = "message", length = 280)
  private @Nullable String message;

  /** When it was declined or withdrawn; null while pending. */
  @Column(name = "closed_at")
  private @Nullable Instant closedAt;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  public TeamJoinRequest(Team team, User user, @Nullable String message) {
    this.team = team;
    this.user = user;
    this.message = message;
  }

  /** Declines or withdraws it: the message is not kept (data minimisation). */
  public void close(JoinRequestStatus outcome, Instant now) {
    this.status = outcome;
    this.message = null;
    this.closedAt = now;
  }
}
