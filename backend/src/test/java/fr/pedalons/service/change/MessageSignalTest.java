package fr.pedalons.service.change;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.messaging.response.ConversationDto;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.change.ChangeHubTest.FakeChannel;
import fr.pedalons.service.messaging.ConversationService;
import fr.pedalons.service.messaging.MessageService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.AsCaller;
import fr.pedalons.util.AsCaller.Caller;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** From a message sent to the streams of those who read it, through Postgres (MSG-2). */
@QuarkusTest
class MessageSignalTest extends AbstractBaseTest {

  @Inject ChangeHub hub;
  @Inject MessageService messageService;
  @Inject ConversationService conversationService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject AsCaller asCaller;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
  }

  @Test
  void aMessageInTheChannelOfAGroup_reachesItsReadersOnly_withoutItsText() throws Exception {
    Domain domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    User admin = dataService.createUser("admin@example.com", "Admin");
    Team team = dataService.createTeam(admin, "Team", "team", Visibility.PUBLIC);
    dataService.enableMessaging(team);
    User registered = dataService.createUser("in@example.com", "In");
    User member = dataService.createUser("out@example.com", "Out");
    dataService.addUserToTeam(registered, team, TeamRole.MEMBER);
    dataService.addUserToTeam(member, team, TeamRole.MEMBER);
    User platformAdmin = dataService.createPlatformAdminUser("platform@example.com", "P");
    Ride ride = dataService.createRide(team, admin, "Ride", "ride", Instant.now());
    RideGroup group = dataService.createRideGroup(admin, ride, "A");
    dataService.createParticipation(group, registered);

    Map<User, FakeChannel> streams = new HashMap<>();
    for (User user : List.of(admin, registered, member, platformAdmin)) {
      FakeChannel stream = new FakeChannel();
      streams.put(user, stream);
      assertTrue(
          hub.subscribe(
              user.getId(),
              user.getId(),
              domain.getId(),
              user == platformAdmin,
              true,
              Map.of(team.getId(), TeamRole.MEMBER),
              stream,
              Instant.now().plusSeconds(60)));
    }
    ConversationDto channel =
        asCaller.call(
            Caller.of(domain, admin),
            () -> conversationService.open("team", "ride", TsidUtils.toString(group.getId())));
    Long id = TsidUtils.toLong(channel.id());
    asCaller.call(
        Caller.of(domain, registered),
        () -> messageService.send(id, UUID.randomUUID(), "Rendez-vous secret", null));

    long deadline = System.nanoTime() + 10_000_000_000L;
    while (messages(streams.get(admin)).size() < 2 && System.nanoTime() < deadline) {
      Thread.sleep(20);
    }
    for (User reader : List.of(admin, registered)) {
      List<String> events = messages(streams.get(reader));
      assertEquals(2, events.size(), events::toString);
      assertTrue(events.getLast().contains("\"conversationId\":\"" + channel.id() + "\""));
      assertTrue(events.getLast().contains("\"rev\":1"));
      assertFalse(events.getLast().contains("secret"));
    }
    assertTrue(messages(streams.get(member)).isEmpty());
    assertTrue(messages(streams.get(platformAdmin)).isEmpty());
  }

  private static List<String> messages(FakeChannel stream) {
    return stream.events.stream().filter(event -> event.startsWith("message|")).toList();
  }
}
