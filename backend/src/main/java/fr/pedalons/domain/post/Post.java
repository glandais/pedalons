package fr.pedalons.domain.post;

import fr.pedalons.domain.common.NotNullableDbValue;
import fr.pedalons.domain.common.Publication;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

@Setter
@Getter
@Entity
@DiscriminatorValue("3")
@NoArgsConstructor
public class Post extends Publication {

  /**
   * Signed by the team: readers are not told who wrote it, only the team's administrators and the
   * author themself are. Defaults to the team's {@link
   * fr.pedalons.domain.team.Team#isPostsAsTeamByDefault()} when a post is created. docs/LEDGER_*.md
   * API-6.
   */
  @Column(name = "signed_as_team")
  @NotNullableDbValue
  private boolean signedAsTeam = true;

  /**
   * Published once already: published again after a return to draft, it keeps the date of its first
   * publication (docs/LEDGER_*.md API-323). Never goes back to false.
   */
  @Column(name = "ever_published")
  @NotNullableDbValue
  private boolean everPublished;

  public Post(
      User createdBy,
      Team team,
      Instant dateTime,
      String name,
      String slug,
      Visibility visibility) {
    super(createdBy, team, dateTime, name, slug, visibility);
  }

  /**
   * Remembers a publication at a change of status. The status left counts too: a backend of the
   * previous release publishes without writing {@link #everPublished}.
   */
  public void noteStatusChange(@Nullable Status previous, Status next) {
    everPublished = everPublished || previous == Status.PUBLISHED || next == Status.PUBLISHED;
  }

  @Override
  public EntityType getEntityType() {
    return EntityType.POST;
  }
}
