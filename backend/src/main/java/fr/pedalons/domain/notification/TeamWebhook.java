package fr.pedalons.domain.notification;

import fr.pedalons.domain.team.Team;
import jakarta.persistence.*;
import lombok.NoArgsConstructor;

/**
 * A team's outgoing webhook: its announcements, posted to a chat channel or any HTTPS endpoint.
 * Hard delete, one per team. Its optional sibling for comments is {@link TeamCommentWebhook}.
 */
@Entity
@Table(
    name = "team_webhooks",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_team_webhooks_team",
          columnNames = {"team_id"})
    })
@NoArgsConstructor
public class TeamWebhook extends TeamWebhookBase {

  public TeamWebhook(Team team, String url, String language, boolean enabled) {
    super(team, url, language, enabled);
  }
}
