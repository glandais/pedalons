package fr.pedalons.service.messaging;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ConversationMembership;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.enums.ConversationWritePolicy;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.AsCaller;
import fr.pedalons.util.AsCaller.Caller;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;

/**
 * Every kind of conversation against every kind of caller, through every method that hands out or
 * takes a message (docs/LEDGER_*.md MSG-1). {@code W}: reads and writes. {@code R}: reads only.
 * {@code -}: gets the answer of a conversation that does not exist. {@code x}: has no account, and
 * is stopped by {@code @Logged} before any conversation is looked for ({@link
 * #anonymousCallersLearnNothing}).
 *
 * <p>A new method of {@link MessageService} fails {@link #everyMethodIsInTheMatrix} until it is
 * added to {@link #OPERATIONS}; a new kind of conversation or of caller is a row or a column here.
 */
@QuarkusTest
class MessagingAccessMatrixTest extends AbstractBaseTest {

  private enum Needs {
    READ,
    WRITE
  }

  /** The caller owns {@code messageId}. */
  private interface Call {
    void on(MessageService service, Long conversationId, Long messageId);
  }

  private record Operation(Needs needs, Call call) {}

  /** In this order: the deletion last. */
  private static final Map<String, Operation> OPERATIONS = new LinkedHashMap<>();

  static {
    OPERATIONS.put("changesSince", new Operation(Needs.READ, (s, c, m) -> s.changesSince(c, 0)));
    OPERATIONS.put("page", new Operation(Needs.READ, (s, c, m) -> s.page(c, null)));
    OPERATIONS.put("markRead", new Operation(Needs.READ, (s, c, m) -> s.markRead(c, 1)));
    OPERATIONS.put(
        "send",
        new Operation(Needs.WRITE, (s, c, m) -> s.send(c, UUID.randomUUID(), "Bonjour", null)));
    OPERATIONS.put("edit", new Operation(Needs.WRITE, (s, c, m) -> s.edit(c, m, "Corrigé")));
    // Taking back one's own words asks for no right to write.
    OPERATIONS.put("delete", new Operation(Needs.READ, (s, c, m) -> s.delete(c, m)));
  }

  private static final String MATRIX =
      """
      conversation     | member organizer admin registered captain otherGroup tripper guest manager invited requested | former otherTeam otherDomain platformAdmin anonymous application ownAlias otherAlias
      ride             | W      W         W     W          W       W          W       W     W       W       W         | -      -         -           -             x         -           W        -
      rideGroup        | -      W         W     W          W       -          -       -     -       -       -         | -      -         -           -             x         -           -        -
      rideRegistered   | -      W         W     W          -       W          -       -     -       -       -         | -      -         -           -             x         -           -        -
      trip             | W      W         W     W          W       W          W       W     W       W       W         | -      -         -           -             x         -           W        -
      tripRegistered   | -      W         W     -          -       -          W       -     -       -       -         | -      -         -           -             x         -           -        -
      stageRegistered  | -      W         W     -          -       -          W       -     -       -       -         | -      -         -           -             x         -           -        -
      teamOpen         | W      W         W     W          W       W          W       W     W       W       W         | -      -         -           -             x         -           W        -
      teamReadOnly     | R      W         W     R          R       R          R       R     R       R       R         | -      -         -           -             x         -           R        -
      teamNews         | R      R         W     R          R       R          R       R     R       R       R         | -      -         -           -             x         -           R        -
      organizers       | -      W         W     -          -       -          -       -     -       -       -         | -      -         -           -             x         -           -        -
      admins           | -      -         W     -          -       -          -       -     -       -       -         | -      -         -           -             x         -           -        -
      invitation       | -      -         -     -          -       -          -       W     W       -       -         | -      -         -           -             x         -           W        -
      invitationManaged| -      -         -     -          -       -          -       R     W       -       -         | -      -         -           -             x         -           R        -
      platform         | -      -         -     -          -       -          -       W     W       -       -         | -      -         -           -             x         -           -        -
      platformNews     | -      -         -     -          -       -          -       R     R       -       -         | -      -         -           -             x         -           -        -
      direct           | -      -         -     -          -       -          -       W     W       -       -         | -      -         -           -             x         -           -        -
      privateGroup     | -      -         -     -          -       -          -       W     W       -       -         | -      -         -           -             x         -           -        -
      """;

  @Inject MessageService messageService;
  @Inject ConversationAudience conversationAudience;
  @Inject MessagingTestData messaging;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject AsCaller asCaller;

  private Domain domain;
  private Team team;
  private User organizer;
  private User manager;
  private Ride ride;
  private RideGroup group;
  private Trip trip;
  private TripStage stage;
  private final Map<String, Caller> callers = new LinkedHashMap<>();
  private final Map<String, Conversation> conversations = new LinkedHashMap<>();

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);

    User admin = user("admin");
    team = dataService.createTeam(admin, "Team", "team", Visibility.PUBLIC);
    dataService.enableMessaging(team);
    organizer = member("organizer", TeamRole.ORGANIZER);
    member("member", TeamRole.MEMBER);
    User registered = member("registered", TeamRole.MEMBER);
    User captain = member("captain", TeamRole.MEMBER);
    User otherGroup = member("otherGroup", TeamRole.MEMBER);
    User tripper = member("tripper", TeamRole.MEMBER);
    User guest = member("guest", TeamRole.MEMBER);
    manager = member("manager", TeamRole.MEMBER);
    User invited = member("invited", TeamRole.MEMBER);
    User requested = member("requested", TeamRole.MEMBER);
    User former = member("former", TeamRole.MEMBER);

    ride = dataService.createRide(team, organizer, "Ride", "ride", Instant.now());
    group = dataService.createRideGroup(organizer, ride, "A");
    RideGroup groupB = dataService.createRideGroup(organizer, ride, "B", 1);
    dataService.setRideGroupLeader(group, captain);
    dataService.createParticipation(group, registered);
    dataService.createParticipation(group, former);
    dataService.createParticipation(groupB, otherGroup);
    trip = dataService.createTrip(team, organizer, "Trip", Instant.now());
    stage = dataService.createTripStage(organizer, trip, "Stage");
    dataService.createTripParticipation(trip, tripper);
    dataService.createTripParticipation(trip, former);

    User otherAdmin = user("otherTeam");
    Team otherTeam = dataService.createTeam(otherAdmin, "Other", "other-team", Visibility.PUBLIC);
    dataService.enableMessaging(otherTeam);
    // The guest is in the other team as well: on its domain, the first one is still closed.
    dataService.addUserToTeam(guest, otherTeam, TeamRole.MEMBER);
    Domain otherDomain = dataService.createDomain("other.test", "Other site", "https://other.test");
    callers.put(
        "otherDomain",
        Caller.of(otherDomain, dataService.createUser(otherDomain, "x@example.com", "X")));
    callers.put(
        "platformAdmin",
        Caller.of(domain, dataService.createPlatformAdminUser("platform@example.com", "P")));
    callers.put("anonymous", Caller.of(domain, null));
    callers.put("application", new Caller(domain, guest, null, true));
    callers.put(
        "ownAlias",
        new Caller(
            domain,
            guest,
            dataService.createDomainAlias("team.test", domain, team, "Team", "https://team.test"),
            false));
    callers.put(
        "otherAlias",
        new Caller(
            domain,
            guest,
            dataService.createDomainAlias(
                "other-team.test", domain, otherTeam, "Other", "https://other-team.test"),
            false));

    ConversationWritePolicy readers = ConversationWritePolicy.READERS;
    save("ride", Conversation.ofContext(ride, null, ConversationReadPolicy.TEAM));
    save(
        "rideGroup",
        Conversation.ofContext(ride, group.getId(), ConversationReadPolicy.REGISTERED));
    save("rideRegistered", Conversation.ofContext(ride, null, ConversationReadPolicy.REGISTERED));
    save("trip", Conversation.ofContext(trip, null, ConversationReadPolicy.TEAM));
    save("tripRegistered", Conversation.ofContext(trip, null, ConversationReadPolicy.REGISTERED));
    save("stageRegistered", Conversation.ofContext(stage, null, ConversationReadPolicy.REGISTERED));
    save("teamOpen", ofTeam(ConversationReadPolicy.TEAM, readers));
    save("teamReadOnly", ofTeam(ConversationReadPolicy.TEAM, ConversationWritePolicy.ORGANIZERS));
    save("teamNews", ofTeam(ConversationReadPolicy.TEAM, ConversationWritePolicy.ADMINS));
    save("organizers", ofTeam(ConversationReadPolicy.ORGANIZERS, readers));
    save("admins", ofTeam(ConversationReadPolicy.ADMINS, readers));
    save("invitation", ofTeam(ConversationReadPolicy.MEMBERS, readers));
    save(
        "invitationManaged",
        ofTeam(ConversationReadPolicy.MEMBERS, ConversationWritePolicy.MANAGERS));
    save("platform", Conversation.ofPlatform(domain, "Entraide", readers));
    save("platformNews", Conversation.ofPlatform(domain, "News", ConversationWritePolicy.ADMINS));
    save("direct", Conversation.between(domain, guest.getId(), manager.getId()));
    save("privateGroup", Conversation.privateGroup(domain, "Us"));

    for (String name :
        List.of(
            "invitation",
            "invitationManaged",
            "platform",
            "platformNews",
            "direct",
            "privateGroup")) {
      Conversation conversation = conversation(name);
      messaging.join(conversation, guest, ConversationMembership.MEMBER, 1);
      messaging.join(conversation, manager, ConversationMembership.MANAGER, 1);
      messaging.join(conversation, invited, ConversationMembership.INVITED, 1);
      messaging.join(conversation, requested, ConversationMembership.REQUESTED, 1);
    }
    // The former member keeps a place on the team's lists, which no longer opens anything.
    messaging.join(conversation("invitation"), former, ConversationMembership.MANAGER, 1);
    messaging.join(conversation("invitationManaged"), former, ConversationMembership.MANAGER, 1);
    dataService.removeMember(former, team);
  }

  @Test
  void everyMethodIsInTheMatrix() {
    assertEquals(
        OPERATIONS.keySet().stream().sorted().toList(),
        Arrays.stream(MessageService.class.getDeclaredMethods())
            .filter(m -> !m.isSynthetic() && !Modifier.isPrivate(m.getModifiers()))
            // The others take a ReadableConversation, which only ConversationAccess hands out.
            .filter(m -> m.getParameterTypes()[0] == Long.class)
            .map(Method::getName)
            .distinct()
            .sorted()
            .toList(),
        "a method of MessageService that no access test calls");
  }

  @Test
  void everyConversationAgainstEveryCaller() {
    List<String> lines = MATRIX.lines().toList();
    List<String> columns = cells(lines.getFirst());
    assertEquals(callers.keySet().stream().sorted().toList(), columns.stream().sorted().toList());
    assertEquals(
        conversations.keySet().stream().sorted().toList(),
        lines.stream().skip(1).map(MessagingAccessMatrixTest::rowName).sorted().toList());

    Stream.Builder<Executable> checks = Stream.builder();
    for (String line : lines.subList(1, lines.size())) {
      List<String> expected = cells(line);
      assertEquals(columns.size(), expected.size(), line);
      for (int i = 0; i < columns.size(); i++) {
        String conversation = rowName(line);
        String caller = columns.get(i);
        String cell = expected.get(i);
        checks.add(() -> assertAccess(cell, caller, conversation(conversation)));
      }
    }
    assertAll(checks.build());
  }

  /**
   * Who is told of a message, asked in one go, is exactly who would be let in one by one ({@link
   * ConversationAudience}): the live stream and the pushes go by it.
   */
  @Test
  void theAudienceOfARide_isWhoeverMayOpenIt() {
    assertAudienceOfTheRide();
    dataService.hideForModeration(ride);
    assertAudienceOfTheRide();
    dataService.setTeamEntityStatus(ride, Status.DRAFT);
    assertAudienceOfTheRide();
  }

  private void assertAudienceOfTheRide() {
    for (String name : List.of("ride", "rideGroup", "rideRegistered")) {
      Conversation conversation = conversation(name);
      Set<Long> audience = conversationAudience.readersOf(conversation.getId());
      Set<Long> readers = new HashSet<>();
      callers.forEach((callerName, caller) -> {
        if (caller.user() != null && !caller.delegated() && caller.alias() == null) {
          boolean reads =
              asCaller.call(
                  caller,
                  () -> {
                    try {
                      messageService.page(conversation.getId(), null);
                      return true;
                    } catch (ConversationNotFoundException e) {
                      return false;
                    }
                  });
          if (reads) {
            readers.add(caller.user().getId());
          }
        }
      });
      assertEquals(readers, audience, name + ", " + ride.getStatus());
    }
  }

  /** Read for good, written in for 30 days after the end. */
  @Test
  void aRideOverForAMonth_isReadOnly() {
    Ride old =
        dataService.createRide(
            team, organizer, "Old", "old", Instant.now().minus(Duration.ofDays(32)));
    Conversation conversation =
        messaging.save(Conversation.ofContext(old, null, ConversationReadPolicy.TEAM));
    assertAccess("R", "member", conversation);
    assertAccess("R", "admin", conversation);
  }

  /** A cancelled ride is where people make other plans; a draft or a deleted one is not there. */
  @Test
  void theStateOfTheRideDecidesForItsConversations() {
    dataService.setTeamEntityStatus(ride, Status.CANCELLED);
    assertAccess("W", "member", conversation("ride"));
    assertAccess("W", "registered", conversation("rideGroup"));

    dataService.setTeamEntityStatus(ride, Status.DRAFT);
    assertAccess("-", "member", conversation("ride"));
    assertAccess("-", "admin", conversation("ride"));
    assertAccess("-", "registered", conversation("rideGroup"));

    dataService.setTeamEntityStatus(ride, Status.PUBLISHED);
    dataService.hideForModeration(ride);
    assertAccess("-", "member", conversation("ride"));
    assertAccess("-", "registered", conversation("rideGroup"));
    assertAccess("W", "organizer", conversation("ride"));
  }

  @Test
  void aDeletedRideClosesItsConversations() {
    dataService.deleteRide(ride);
    assertAccess("-", "member", conversation("ride"));
    assertAccess("-", "admin", conversation("rideGroup"));
  }

  @Test
  void aStageFollowsItsTrip() {
    dataService.setTeamEntityStatus(trip, Status.DRAFT);
    assertAccess("-", "tripper", conversation("stageRegistered"));
    dataService.setTeamEntityStatus(trip, Status.PUBLISHED);
    assertAccess("W", "tripper", conversation("stageRegistered"));
    dataService.deleteTripStage(stage);
    assertAccess("-", "admin", conversation("stageRegistered"));
    assertAccess("W", "tripper", conversation("tripRegistered"));
  }

  /** Not the ride's: the conversation of a group never becomes one of everybody registered. */
  @Test
  void theConversationOfADeletedGroupIsLeftToTheOrganizersToRead() {
    RideGroup empty = dataService.createRideGroup(organizer, ride, "C", 2);
    Conversation conversation =
        messaging.save(
            Conversation.ofContext(ride, empty.getId(), ConversationReadPolicy.REGISTERED));
    assertAccess("W", "organizer", conversation);
    dataService.deleteRideGroup(empty);
    assertAccess("R", "organizer", conversation);
    assertAccess("-", "registered", conversation);
  }

  @Test
  void aDeletedTeamClosesItsConversations() {
    dataService.softDeleteTeam(team);
    assertAccess("-", "admin", conversation("teamOpen"));
    assertAccess("-", "guest", conversation("invitation"));
    assertAccess("W", "guest", conversation("direct"));
  }

  @Test
  void aClosedConversationIsReadOnly() {
    for (ConversationState state : List.of(ConversationState.LOCKED, ConversationState.ARCHIVED)) {
      messaging.setState(conversation("teamOpen"), state);
      assertAccess("R", "admin", conversation("teamOpen"));
      assertAccess("R", "member", conversation("teamOpen"));
      assertAccess("-", "otherTeam", conversation("teamOpen"));
    }
  }

  /** Their role on the site opens nothing; the news of the site they joined are theirs to write. */
  @Test
  void aPlatformAdminReadsWhatTheirOwnMembershipOpens() {
    Caller platformAdmin = callers.get("platformAdmin");
    messaging.join(
        conversation("platformNews"), platformAdmin.user(), ConversationMembership.MEMBER, 1);
    assertAccess("W", "platformAdmin", conversation("platformNews"));
    dataService.addUserToTeam(platformAdmin.user(), team, TeamRole.MEMBER);
    assertAccess("W", "platformAdmin", conversation("teamOpen"));
    assertAccess("-", "platformAdmin", conversation("admins"));
    assertAccess("-", "platformAdmin", conversation("direct"));
  }

  @Test
  void leavingTheGroupClosesItsConversationAtOnce() {
    dataService.setRideGroupLeader(group, null);
    assertAccess("-", "captain", conversation("rideGroup"));
  }

  /** The same refusal whether the conversation exists or not. */
  @Test
  void anonymousCallersLearnNothing() {
    for (Long id : List.of(conversation("teamOpen").getId(), 1L)) {
      assertThrows(
          ForbiddenException.class,
          () -> asCaller.call(callers.get("anonymous"), () -> messageService.page(id, null)));
    }
  }

  /** Every operation, as this caller, on a message of their own (someone's, when they are nobody). */
  private void assertAccess(String expected, String callerName, Conversation conversation) {
    Caller caller = callers.get(callerName);
    User author = caller.user() == null ? organizer : caller.user();
    messaging.forgetMessages();
    Long messageId = messaging.write(conversation, author, "Rendez-vous à 8 h");
    String where =
        callerName
            + " on "
            + conversation.getNaturalKey()
            + "/"
            + conversation.getTitle()
            + " "
            + conversation.getReadPolicy();
    Map<String, String> wanted =
        OPERATIONS.entrySet().stream()
            .collect(
                Collectors.toMap(
                    Map.Entry::getKey,
                    e ->
                        switch (expected) {
                          case "W" -> "done";
                          case "R" -> e.getValue().needs() == Needs.READ ? "done" : "forbidden";
                          case "-" -> "not found";
                          case "x" -> "forbidden";
                          default -> throw new IllegalArgumentException(expected);
                        },
                    (a, b) -> a,
                    LinkedHashMap::new));
    Map<String, String> got = new LinkedHashMap<>();
    OPERATIONS.forEach((name, operation) ->
        got.put(
            name,
            asCaller.call(
                caller,
                () -> {
                  try {
                    operation.call().on(messageService, conversation.getId(), messageId);
                    return "done";
                  } catch (ConversationNotFoundException e) {
                    return "not found";
                  } catch (ForbiddenException e) {
                    return "forbidden";
                  }
                })));
    assertEquals(wanted, got, where);
  }

  private static String rowName(String line) {
    return line.substring(0, line.indexOf('|')).strip();
  }

  private static List<String> cells(String line) {
    return Arrays.stream(line.substring(line.indexOf('|') + 1).split("[\\s|]+"))
        .filter(cell -> !cell.isEmpty())
        .toList();
  }

  private Conversation conversation(String name) {
    return conversations.get(name);
  }

  private void save(String name, Conversation conversation) {
    conversations.put(name, messaging.save(conversation));
  }

  private Conversation ofTeam(ConversationReadPolicy read, ConversationWritePolicy write) {
    return Conversation.ofTeam(team, "Channel", read, write, true);
  }

  private User user(String name) {
    User user = dataService.createUser(name + "@example.com", name);
    callers.put(name, Caller.of(domain, user));
    return user;
  }

  private User member(String name, TeamRole role) {
    User user = user(name);
    dataService.addUserToTeam(user, team, role);
    return user;
  }
}
