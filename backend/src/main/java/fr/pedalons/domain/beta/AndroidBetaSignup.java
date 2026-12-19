package fr.pedalons.domain.beta;

import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

/**
 * A member who asked for the Android app while it is in closed test on Google Play
 * (docs/LEDGER_*.md API-299). The testers' Google group is managed by hand: {@code groupAddedAt}
 * records that an admin added them, and starts the delay before the link is mailed.
 */
@Setter
@Getter
@Entity
@Table(name = "android_beta_signups")
@NoArgsConstructor
public class AndroidBetaSignup {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false, unique = true)
  private User user;

  /** The member's language at sign-up: the link leaves from a scheduler, with no request. */
  @Column(name = "language", nullable = false, length = 5)
  private String language;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  /** When the team is to be told of this sign-up; null once it was. */
  @Column(name = "notice_due_at")
  private @Nullable Instant noticeDueAt;

  /** When an admin ticked « added to the Google group »; null while they have not. */
  @Column(name = "group_added_at")
  private @Nullable Instant groupAddedAt;

  /** When the link is to be mailed; null when none is owed. */
  @Column(name = "link_due_at")
  private @Nullable Instant linkDueAt;

  /** The last time the link was mailed; null while it never was. */
  @Column(name = "link_sent_at")
  private @Nullable Instant linkSentAt;
}
