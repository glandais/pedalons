package fr.pedalons.domain.ride;

import fr.pedalons.domain.common.BaseEntity;
import fr.pedalons.domain.user.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

@Setter
@Getter
@Entity
@Table(
    name = "ride_participations",
    uniqueConstraints = {@UniqueConstraint(columnNames = {"ride_group_id", "user_id"})},
    indexes = {
      @Index(name = "idx_ride_participations_user_group", columnList = "user_id, ride_group_id")
    })
@NoArgsConstructor
public class RideParticipation extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "ride_group_id", nullable = false)
  private RideGroup rideGroup;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  private User user;

  @Column(name = "registered_at", nullable = false)
  private Instant registeredAt = Instant.now();

  /**
   * When someone ticked this person as there at the start (docs/LEDGER_*.md API-348); null when not
   * ticked. Never in a participant list: only {@code RollCallService} and the person's own export
   * read it, and {@code RideDaySweep} erases it.
   */
  @Column(name = "present_at")
  private @Nullable Instant presentAt;

  public RideParticipation(RideGroup rideGroup, User user) {
    super(user);
    this.rideGroup = rideGroup;
    this.user = user;
  }
}
