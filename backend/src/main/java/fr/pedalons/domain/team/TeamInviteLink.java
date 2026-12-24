package fr.pedalons.domain.team;

import fr.pedalons.domain.common.BaseEntity;
import fr.pedalons.domain.user.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * The link by which anyone who holds it may join a team as a member (docs/LEDGER_*.md API-340).
 *
 * <p>One row per team at most; creating a new link replaces the row, revoking deletes it, so an
 * unknown, a revoked and an expired link are the same thing: nothing found. The token is kept in the
 * clear so that managers can copy the link again (see {@code V149__team_invite_links.sql}); it goes
 * into no log, export or error. No {@code @ToString} for that reason.
 */
@Getter
@Entity
@Table(
    name = "team_invite_links",
    uniqueConstraints = {
      @UniqueConstraint(name = "uk_team_invite_links_team", columnNames = "team_id"),
      @UniqueConstraint(name = "uk_team_invite_links_token", columnNames = "token")
    })
@NoArgsConstructor
public class TeamInviteLink extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "team_id", nullable = false)
  private Team team;

  @Column(name = "token", nullable = false, length = 64)
  private String token;

  @Column(name = "expires_at", nullable = false)
  private Instant expiresAt;

  public TeamInviteLink(User creator, Team team, String token, Instant expiresAt) {
    super(creator);
    this.team = team;
    this.token = token;
    this.expiresAt = expiresAt;
  }
}
