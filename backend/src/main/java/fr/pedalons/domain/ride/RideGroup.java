package fr.pedalons.domain.ride;

import fr.pedalons.domain.common.BaseEntity;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Practice;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

@Setter
@Getter
@Entity
@Table(
    name = "ride_groups",
    indexes = {
      @Index(columnList = "ride_id"),
      @Index(name = "idx_ride_groups_ride_start", columnList = "ride_id, start_at"),
    })
@NoArgsConstructor
public class RideGroup extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "ride_id", nullable = false)
  private Ride ride;

  @Column(name = "name", nullable = false, length = 250)
  private String name;

  /**
   * When the group leaves: the time the request gives it, in the ride's zone, on the ride's local
   * date (the next day for a time more than 12 h before the ride's, docs/LEDGER_*.md API-343);
   * the ride's own start when it gives none. Written on every save of the ride, so a date
   * change moves every group. The one value every reader takes (docs/LEDGER_*.md API-60): the time
   * a client edits is read back from it ({@code EventTimezoneResolver.ownTime}).
   */
  @Column(name = "start_at", nullable = false)
  private Instant startAt;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "route_id")
  @Nullable
  private Route route;

  @Column(name = "average_speed")
  @Nullable
  private Float averageSpeed;

  @Column(name = "max_participants")
  @Nullable
  private Integer maxParticipants;

  /** What the group rides, when the organiser said so (docs/LEDGER_*.md API-232). Null: not said. */
  @Enumerated(EnumType.STRING)
  @Column(name = "practice", length = 16)
  @Nullable
  private Practice practice;

  @Column(name = "sort_order", nullable = false)
  private int sortOrder = 0;

  /**
   * The member who leads this group, when one is designated.
   *
   * <p>Distinct from {@link BaseEntity#createdBy}, which holds whoever created the <em>ride</em>
   * and is therefore identical across all its groups — reading it as a leader would be wrong on
   * almost every group. Null means "not designated", not "unknown": clients render no pill rather
   * than falling back on anything.
   *
   * <p>Lazy, like every other to-one here: a ride's groups are mapped in one pass, so batch fetch
   * resolves the whole set in a single query rather than one per group.
   */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "leader_id")
  @Nullable
  private User leader;

  @OneToMany(mappedBy = "rideGroup", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<RideParticipation> participations = new ArrayList<>();

  public RideGroup(User creator, Ride ride, String name) {
    super(creator);
    this.ride = ride;
    this.name = name;
    // It leaves with its ride until the ride's save gives it its own time.
    this.startAt = ride.getDateTime();
  }

  /**
   * Whether the group has left at {@code now}: from then on it takes no new registration ({@code
   * RIDE_PAST}). The one test of the join endpoints ({@code RideService.checkJoinable}) and of the
   * {@code canRegister} of a ride detail ({@code ContentPermissions}), docs/LEDGER_*.md API-170,
   * API-176.
   */
  public boolean hasLeft(Instant now) {
    return startAt.isBefore(now);
  }

  public void addParticipation(RideParticipation participation) {
    participations.add(participation);
    participation.setRideGroup(this);
  }

  public int getCurrentParticipants() {
    return participations.size();
  }

  /**
   * The capacity the team lets apply: null when it switched group sizes off. The stored value
   * stays, so switching back on restores it. docs/LEDGER_*.md API-237.
   */
  public @Nullable Integer effectiveMaxParticipants() {
    return ride.getTeam().isEnableGroupCapacity() ? maxParticipants : null;
  }

  /**
   * The capitaine the team lets show: null when it switched capitaines off. Never {@code
   * createdBy}. docs/LEDGER_*.md API-237.
   */
  public @Nullable User effectiveLeader() {
    return ride.getTeam().isEnableGroupLeader() ? leader : null;
  }

  public boolean hasCapacity() {
    Integer max = effectiveMaxParticipants();
    return max == null || getCurrentParticipants() < max;
  }
}
