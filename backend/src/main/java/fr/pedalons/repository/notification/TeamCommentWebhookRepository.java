package fr.pedalons.repository.notification;

import fr.pedalons.domain.notification.TeamCommentWebhook;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Optional;

/** The team's optional comments webhook (NOTIF-23): at most one per team. */
@ApplicationScoped
public class TeamCommentWebhookRepository implements PanacheRepository<TeamCommentWebhook> {

  public Optional<TeamCommentWebhook> findByTeam(Long teamId) {
    return find("team.id", teamId).firstResultOptional();
  }
}
