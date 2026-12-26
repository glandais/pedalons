package fr.pedalons.api.comments;

import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.enterprise.inject.Typed;

/**
 * The comments of a ride, as the installed apps and the MCP server ask for them, once the team's
 * rides have discussions (docs/LEDGER_*.md MSG-2): they must not see the difference. {@code @Typed}:
 * as a bean it must not answer for the class it extends, which is a test of its own.
 */
@QuarkusTest
@Typed(MessagingRideCommentResourceTest.class)
class MessagingRideCommentResourceTest extends RideCommentResourceTest {

  @Override
  protected String createEntity(Team team, User creator) {
    dataService.enableMessaging(team);
    return super.createEntity(team, creator);
  }
}
