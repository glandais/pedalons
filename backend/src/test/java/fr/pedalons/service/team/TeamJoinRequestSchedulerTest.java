package fr.pedalons.service.team;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.JoinRequestStatus;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.team.TeamJoinRequestRepository;
import fr.pedalons.service.notification.NotificationDispatchService;
import fr.pedalons.util.NotificationTestData;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The nightly retention of requests to join (docs/LEDGER_*.md API-341). */
@QuarkusTest
class TeamJoinRequestSchedulerTest extends AbstractBaseTest {

  @Inject TeamInvitationScheduler scheduler;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject NotificationTestData notifications;
  @Inject NotificationDispatchService dispatch;
  @Inject TeamJoinRequestRepository requestRepository;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    dataService.getOrCreateDefaultDomain();
  }

  @Test
  void sweep_keepsAPendingRequestNinetyDays() {
    User admin = dataService.createUser("admin@example.com", "Admin");
    User asker = dataService.createUser("asker@example.com", "Asker");
    Team recent = dataService.createTeam(admin, "Recent", "recent", Visibility.PUBLIC);
    Team old = dataService.createTeam(admin, "Old", "old", Visibility.PUBLIC);
    dataService.createJoinRequest(recent, asker, "m");
    dataService.createJoinRequest(old, asker, "m");
    dataService.ageJoinRequests(recent, Duration.ofDays(89));
    dataService.ageJoinRequests(old, Duration.ofDays(91));

    scheduler.sweepInvitations();

    assertEquals(1, dataService.joinRequests(recent).size());
    assertEquals(List.of(), dataService.joinRequests(old));
  }

  @Test
  void sweep_takesTheNotificationWithTheUnansweredRequest() {
    User admin = dataService.createUser("admin@example.com", "Admin");
    User asker = dataService.createUser("asker@example.com", "Asker");
    Team recent = dataService.createTeam(admin, "Recent", "recent", Visibility.PUBLIC);
    Team old = dataService.createTeam(admin, "Old", "old", Visibility.PUBLIC);
    tell(dataService.createJoinRequest(recent, asker, "m"));
    tell(dataService.createJoinRequest(old, asker, "m"));
    assertEquals(2, notifications.notificationCount());
    dataService.ageJoinRequests(old, Duration.ofDays(91));

    scheduler.sweepInvitations();

    assertEquals(1, notifications.notificationCount());
    assertEquals(1, notifications.events().size());
    assertEquals(1, dataService.joinRequests(recent).size());
  }

  /** What asking tells the administrators, as the service does it. */
  private void tell(Long requestId) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            dispatch.sendJoinRequest(
                requestRepository.findById(requestId), NotificationChange.JOIN_REQUESTED));
  }

  @Test
  void sweep_keepsARefusalThirtyDays_andAWithdrawalOne() {
    User admin = dataService.createUser("admin@example.com", "Admin");
    User asker = dataService.createUser("asker@example.com", "Asker");
    Team keptRefusal = dataService.createTeam(admin, "A", "a", Visibility.PUBLIC);
    Team oldRefusal = dataService.createTeam(admin, "B", "b", Visibility.PUBLIC);
    Team keptWithdrawal = dataService.createTeam(admin, "C", "c", Visibility.PUBLIC);
    Team oldWithdrawal = dataService.createTeam(admin, "D", "d", Visibility.PUBLIC);
    dataService.createClosedJoinRequest(keptRefusal, asker, JoinRequestStatus.DECLINED);
    dataService.createClosedJoinRequest(oldRefusal, asker, JoinRequestStatus.DECLINED);
    dataService.createClosedJoinRequest(keptWithdrawal, asker, JoinRequestStatus.WITHDRAWN);
    dataService.createClosedJoinRequest(oldWithdrawal, asker, JoinRequestStatus.WITHDRAWN);
    dataService.ageJoinRequests(keptRefusal, Duration.ofDays(29));
    dataService.ageJoinRequests(oldRefusal, Duration.ofDays(31));
    dataService.ageJoinRequests(keptWithdrawal, Duration.ofHours(23));
    dataService.ageJoinRequests(oldWithdrawal, Duration.ofHours(25));

    scheduler.sweepInvitations();

    assertEquals(1, dataService.joinRequests(keptRefusal).size());
    assertEquals(List.of(), dataService.joinRequests(oldRefusal));
    assertEquals(1, dataService.joinRequests(keptWithdrawal).size());
    assertEquals(List.of(), dataService.joinRequests(oldWithdrawal));
  }
}
