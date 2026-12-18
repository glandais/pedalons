package fr.pedalons.domain.ride;

import fr.pedalons.domain.common.Publication;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.ridetemplate.RideTemplate;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.Visibility;
import jakarta.persistence.*;
import java.time.*;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.jspecify.annotations.Nullable;

@Setter
@Getter
@Entity
@DiscriminatorValue("1")
@NoArgsConstructor
public class Ride extends Publication {

  @OneToMany(mappedBy = "ride", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<RideGroup> groups = new ArrayList<>();

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "place_start_id")
  // As in V132: the tests' schema is Hibernate's, not Flyway's.
  @OnDelete(action = OnDeleteAction.SET_NULL)
  @Nullable
  private Place start;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "place_end_id")
  // As in V132: the tests' schema is Hibernate's, not Flyway's.
  @OnDelete(action = OnDeleteAction.SET_NULL)
  @Nullable
  private Place end;

  /**
   * The template the ride was created from, null for any other ride, for one created before this
   * was kept, or once the template is deleted (docs/LEDGER_*.md API-244). Set on creation only.
   * Read its id through the reference, never its fields: a list row must not load the template.
   */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "template_id")
  // As in V106: the tests' schema is Hibernate's, not Flyway's.
  @OnDelete(action = OnDeleteAction.SET_NULL)
  @Nullable
  private RideTemplate template;

  public Ride(
      User createdBy,
      Team team,
      Instant dateTime,
      String name,
      String slug,
      Visibility visibility) {
    super(createdBy, team, dateTime, name, slug, visibility);
  }

  public void addGroup(RideGroup group) {
    groups.add(group);
    group.setRide(this);
  }

  /**
   * Whether one of the groups has not left yet at {@code now} — {@link RideGroup#hasLeft}, the test
   * a join applies to the group it is asked for. False for a ride without a group: there is nothing
   * to join. Walks {@link #getGroups()}: for a detail, never a list row (docs/LEDGER_*.md API-176).
   */
  public boolean hasGroupStillToLeave(Instant now) {
    return groups.stream().anyMatch(group -> !group.hasLeft(now));
  }

  public int getParticipantCount() {
    return groups.stream().mapToInt(RideGroup::getCurrentParticipants).sum();
  }

  public int getGroupCount() {
    return groups.size();
  }

  @Override
  public EntityType getEntityType() {
    return EntityType.RIDE;
  }
}
