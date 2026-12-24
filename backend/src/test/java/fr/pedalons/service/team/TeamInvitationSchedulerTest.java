package fr.pedalons.service.team;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The nightly sweep deletes lapsed invitation links (docs/LEDGER_*.md API-340). */
@QuarkusTest
class TeamInvitationSchedulerTest extends AbstractBaseTest {

  @Inject TeamInvitationScheduler scheduler;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    dataService.getOrCreateDefaultDomain();
  }

  @Test
  void sweep_deletesExpiredLinksAndKeepsLiveOnes() {
    User admin = dataService.createUser("admin@example.com", "Admin");
    Team lapsed = dataService.createTeam(admin, "Lapsed", "lapsed", Visibility.PUBLIC);
    Team live = dataService.createTeam(admin, "Live", "live", Visibility.PUBLIC);
    dataService.createInviteLink(lapsed, admin, Instant.now().minusSeconds(60));
    dataService.createInviteLink(live, admin, Instant.now().plusSeconds(3600));

    scheduler.sweepInvitations();

    assertEquals(0, dataService.countInviteLinks(lapsed));
    assertEquals(1, dataService.countInviteLinks(live));
  }
}
