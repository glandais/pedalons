package fr.pedalons.domain.ride;

import fr.pedalons.domain.common.BaseEntity;
import fr.pedalons.domain.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.jspecify.annotations.Nullable;

/**
 * After the ride: who came and how it went, for one group (docs/LEDGER_*.md API-347). At most one
 * row per group, and no row when both texts are empty.
 *
 * <p>A table of its own, with no collection on {@link RideGroup}: saving a ride never touches it,
 * and writing here changes the version of neither the group nor the ride. {@link
 * BaseEntity#getCreatedBy()} is who wrote first, {@link #lastEditor} who wrote last.
 */
@Setter
@Getter
@Entity
@Table(
    name = "ride_group_stories",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_ride_group_stories_group", columnNames = "ride_group_id"))
@NoArgsConstructor
public class RideGroupStory extends BaseEntity {

  // The database drops the text with its group, however the group goes (ride update, purge).
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "ride_group_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private RideGroup rideGroup;

  /** Who came, in words: never a number to add up. */
  @Column(name = "turnout", length = 120)
  @Nullable
  private String turnout;

  @Column(name = "text", length = 2000)
  @Nullable
  private String text;

  /** Whether {@link #lastEditor} was the group's capitaine when they wrote. */
  @Column(name = "written_as_leader", nullable = false)
  private boolean writtenAsLeader;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "last_editor_id", nullable = false)
  private User lastEditor;

  public RideGroupStory(User creator, RideGroup rideGroup) {
    super(creator);
    this.rideGroup = rideGroup;
    this.lastEditor = creator;
  }
}
