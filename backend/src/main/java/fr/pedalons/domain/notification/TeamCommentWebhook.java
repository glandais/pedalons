package fr.pedalons.domain.notification;

import fr.pedalons.domain.team.Team;
import jakarta.persistence.*;
import lombok.NoArgsConstructor;

/**
 * A team's second, optional webhook (NOTIF-23): the comments of its rides and trips, posted to a
 * channel of their own. The author of a comment is never named there: the channel is outside
 * Pédalons and may be read by people who are not members (docs/LEDGER_*.md API-144).
 *
 * <p>A table of its own rather than a column on {@code team_webhooks}: the previous release, still
 * serving during a rolling deploy, reads that table as one row per team.
 */
@Entity
@Table(
    name = "team_comment_webhooks",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_team_comment_webhooks_team",
          columnNames = {"team_id"})
    })
@NoArgsConstructor
public class TeamCommentWebhook extends TeamWebhookBase {

  public TeamCommentWebhook(Team team, String url, String language, boolean enabled) {
    super(team, url, language, enabled);
  }
}
