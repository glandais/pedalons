package fr.pedalons.service.change;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.enums.TeamRole;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** docs/LEDGER_*.md API-243: who receives which signal, without Quarkus. */
class ChangeHubTest {

  private static final long DOMAIN = 1;
  private static final long SESSION = 100;
  private static final Instant LATER = Instant.now().plusSeconds(600);

  private ChangeHub hub;

  @BeforeEach
  void setUp() {
    hub = new ChangeHub();
    hub.objectMapper = JsonMapper.builder().build();
  }

  /** Records what a client would receive. */
  static class FakeChannel implements SseChannel {
    final List<String> events = new CopyOnWriteArrayList<>();
    final List<String> comments = new CopyOnWriteArrayList<>();
    volatile boolean closed;

    @Override
    public CompletionStage<?> send(String event, String id, String data) {
      events.add(event + "|" + data);
      return CompletableFuture.completedFuture(null);
    }

    @Override
    public CompletionStage<?> comment(String text) {
      comments.add(text);
      return CompletableFuture.completedFuture(null);
    }

    @Override
    public boolean isClosed() {
      return closed;
    }

    @Override
    public void close() {
      closed = true;
    }
  }

  private FakeChannel subscribe(long userId, long domainId, boolean admin, Set<Long> teams) {
    FakeChannel channel = new FakeChannel();
    hub.subscribe(userId, SESSION, domainId, admin, true, members(teams), channel, LATER);
    return channel;
  }

  private FakeChannel subscribeSession(long userId, long sessionId) {
    FakeChannel channel = new FakeChannel();
    hub.subscribe(userId, sessionId, DOMAIN, false, true, members(Set.of(10L)), channel, LATER);
    return channel;
  }

  private static Map<Long, TeamRole> members(Set<Long> teams) {
    return teams.stream().collect(Collectors.toMap(t -> t, t -> TeamRole.MEMBER));
  }

  private static ChangeNotification ride(long domainId, long teamId) {
    return new ChangeNotification(
        domainId,
        ChangeType.RIDE,
        "0abc",
        teamId,
        "team-" + teamId,
        "ride-1",
        "PUBLISHED",
        null,
        Set.of(ChangeNature.EDITED));
  }

  private static ChangeNotification draft(long domainId, long teamId, ChangeNature nature) {
    return new ChangeNotification(
        domainId,
        ChangeType.RIDE,
        "0abc",
        teamId,
        "team-" + teamId,
        "ride-draft",
        "DRAFT",
        null,
        Set.of(nature));
  }

  private static ChangeNotification preview(long domainId, long ownerId) {
    return new ChangeNotification(
        domainId,
        ChangeType.PREVIEW,
        "6f9619ff-8b86-d011-b42d-00c04fc964ff",
        null,
        null,
        null,
        null,
        ownerId,
        Set.of(ChangeNature.ELEVATION_HD));
  }

  @Test
  void opening_sendsAnOkComment() {
    FakeChannel channel = subscribe(1, DOMAIN, false, Set.of());
    assertEquals(List.of("ok"), channel.comments);
  }

  @Test
  void member_receivesTheSignalOfHerTeam() {
    FakeChannel member = subscribe(1, DOMAIN, false, Set.of(10L));

    hub.dispatch(ride(DOMAIN, 10));

    assertEquals(1, member.events.size());
    String event = member.events.get(0);
    assertTrue(event.startsWith("change|"), event);
    assertTrue(event.contains("\"type\":\"RIDE\""), event);
    assertTrue(event.contains("\"team\":\"team-10\""), event);
    assertTrue(event.contains("\"slug\":\"ride-1\""), event);
    assertTrue(event.contains("\"natures\":[\"EDITED\"]"), event);
    // Nothing internal leaves the backend.
    assertFalse(event.contains("domainId"), event);
    assertFalse(event.contains("teamId"), event);
    assertFalse(event.contains("ownerUserId"), event);
  }

  @Test
  void aNewSlug_travelsWithTheOldOne() {
    FakeChannel member = subscribe(1, DOMAIN, false, Set.of(10L));
    ChangeNotification n = ride(DOMAIN, 10);

    hub.dispatch(
        new ChangeNotification(
            n.domainId(),
            n.type(),
            n.id(),
            n.teamId(),
            n.teamSlug(),
            n.slug(),
            n.status(),
            null,
            n.natures(),
            "ride-0"));

    // A page open under the old address learns the move (docs/LEDGER_*.md API-260)
    String event = member.events.get(0);
    assertTrue(event.contains("\"slug\":\"ride-1\""), event);
    assertTrue(event.contains("\"previousSlug\":\"ride-0\""), event);
  }

  @Test
  void nonMember_receivesNothing() {
    FakeChannel other = subscribe(2, DOMAIN, false, Set.of(11L));
    FakeChannel none = subscribe(3, DOMAIN, false, Set.of());

    hub.dispatch(ride(DOMAIN, 10));

    assertTrue(other.events.isEmpty());
    assertTrue(none.events.isEmpty());
  }

  @Test
  void anotherDomain_receivesNothing_evenAnAdminOrAMemberOfTheSameTeamId() {
    FakeChannel member = subscribe(1, 2, false, Set.of(10L));
    FakeChannel admin = subscribe(2, 2, true, Set.of());

    hub.dispatch(ride(DOMAIN, 10));

    assertTrue(member.events.isEmpty());
    assertTrue(admin.events.isEmpty());
  }

  @Test
  void preview_goesToItsOwnerOnly() {
    FakeChannel owner = subscribe(1, DOMAIN, false, Set.of(10L));
    FakeChannel other = subscribe(2, DOMAIN, false, Set.of(10L));
    FakeChannel admin = subscribe(3, DOMAIN, true, Set.of());

    hub.dispatch(preview(DOMAIN, 1));

    assertEquals(1, owner.events.size());
    assertTrue(owner.events.get(0).contains("\"id\":\"6f9619ff-8b86-d011-b42d-00c04fc964ff\""));
    assertTrue(other.events.isEmpty());
    assertTrue(admin.events.isEmpty());
  }

  @Test
  void platformAdmin_receivesTheSignalOfATeamSheIsNotAMemberOf() {
    FakeChannel admin = subscribe(9, DOMAIN, true, Set.of());

    hub.dispatch(ride(DOMAIN, 10));

    assertEquals(1, admin.events.size());
  }

  @Test
  void aPersonHoldsAtMostTenStreams_theOldestIsClosed() {
    List<FakeChannel> channels = new ArrayList<>();
    for (int i = 0; i < ChangeHub.MAX_STREAMS_PER_USER + 1; i++) {
      channels.add(subscribe(1, DOMAIN, false, Set.of(10L)));
    }

    assertTrue(channels.get(0).closed);
    for (int i = 1; i < channels.size(); i++) {
      assertFalse(channels.get(i).closed);
    }
    assertEquals(ChangeHub.MAX_STREAMS_PER_USER, hub.streamCount());

    hub.dispatch(ride(DOMAIN, 10));
    assertTrue(channels.get(0).events.isEmpty());
    assertEquals(1, channels.get(10).events.size());
  }

  @Test
  void theCapIsPerPerson() {
    for (int i = 0; i < ChangeHub.MAX_STREAMS_PER_USER; i++) {
      subscribe(1, DOMAIN, false, Set.of());
    }
    FakeChannel someoneElse = subscribe(2, DOMAIN, false, Set.of());
    assertFalse(someoneElse.closed);
    assertEquals(ChangeHub.MAX_STREAMS_PER_USER + 1, hub.streamCount());
  }

  @Test
  void aFailedSend_dropsTheStream() {
    FakeChannel failing =
        new FakeChannel() {
          @Override
          public CompletionStage<?> send(String event, String id, String data) {
            return CompletableFuture.failedFuture(new IllegalStateException("gone"));
          }
        };
    hub.subscribe(1, SESSION, DOMAIN, false, true, members(Set.of(10L)), failing, LATER);

    hub.dispatch(ride(DOMAIN, 10));

    assertEquals(0, hub.streamCount());
    assertTrue(failing.closed);
  }

  @Test
  void heartbeat_closesExpiredStreamsAndPingsTheOthers() {
    FakeChannel expired = new FakeChannel();
    hub.subscribe(
        1, SESSION, DOMAIN, false, true, Map.of(), expired, Instant.now().minusSeconds(1));
    FakeChannel live = subscribe(2, DOMAIN, false, Set.of());

    hub.heartbeat();

    assertTrue(expired.closed);
    assertEquals(List.of("ok", "ping"), live.comments);
    assertEquals(1, hub.streamCount());
  }

  @Test
  void anEndedSession_closesItsStreamsOnly() {
    FakeChannel ended = subscribeSession(1, 101);
    FakeChannel endedToo = subscribeSession(1, 101);
    FakeChannel otherSession = subscribeSession(1, 102);
    FakeChannel someoneElse = subscribeSession(2, 201);
    List<Set<Long>> asked = new ArrayList<>();

    hub.closeEndedSessions(ids -> {
      asked.add(Set.copyOf(ids));
      return Set.of(102L, 201L);
    });

    // One reading for all the streams, each session once
    assertEquals(List.of(Set.of(101L, 102L, 201L)), asked);
    assertTrue(ended.closed);
    assertTrue(endedToo.closed);
    assertFalse(otherSession.closed);
    assertFalse(someoneElse.closed);
    assertEquals(2, hub.streamCount());

    hub.dispatch(ride(DOMAIN, 10));
    assertTrue(ended.events.isEmpty());
    assertEquals(1, otherSession.events.size());
    assertEquals(1, someoneElse.events.size());
  }

  @Test
  void aStreamOpenedWhileTheSessionsAreRead_isNotClosed() {
    subscribeSession(1, 101);
    List<FakeChannel> late = new ArrayList<>();

    hub.closeEndedSessions(ids -> {
      late.add(subscribeSession(2, 201));
      return Set.of();
    });

    assertFalse(late.get(0).closed);
    assertEquals(1, hub.streamCount());
  }

  @Test
  void sessionsThatCannotBeRead_closeNothing() {
    FakeChannel channel = subscribeSession(1, 101);

    hub.closeEndedSessions(ids -> {
      throw new IllegalStateException("database down");
    });

    assertFalse(channel.closed);
    assertEquals(1, hub.streamCount());
  }

  @Test
  void withoutAStream_noSessionIsRead() {
    hub.closeEndedSessions(ids -> {
      throw new AssertionError("read for nothing");
    });
    assertEquals(0, hub.streamCount());
  }

  @Test
  void resync_goesToEveryStream() {
    FakeChannel a = subscribe(1, DOMAIN, false, Set.of());
    FakeChannel b = subscribe(2, 7, false, Set.of());

    hub.resync();

    assertEquals(List.of("resync|{}"), a.events);
    assertEquals(List.of("resync|{}"), b.events);
  }

  @Test
  void closeAll_closesEveryStream() {
    FakeChannel a = subscribe(1, DOMAIN, false, Set.of());
    hub.closeAll();
    assertTrue(a.closed);
    assertEquals(0, hub.streamCount());
  }

  @Test
  void draft_isHiddenFromMembers_shownToOrganisers() {
    FakeChannel member = new FakeChannel();
    FakeChannel organizer = new FakeChannel();
    hub.subscribe(1, SESSION, DOMAIN, false, true, Map.of(10L, TeamRole.MEMBER), member, LATER);
    hub.subscribe(
        2, SESSION, DOMAIN, false, true, Map.of(10L, TeamRole.ORGANIZER), organizer, LATER);

    hub.dispatch(draft(DOMAIN, 10, ChangeNature.EDITED));
    assertTrue(member.events.isEmpty());
    assertEquals(1, organizer.events.size());

    // A draft that just went back from published: the member must drop it from their lists.
    hub.dispatch(draft(DOMAIN, 10, ChangeNature.STATUS));
    assertEquals(1, member.events.size());
  }

  @Test
  void closedForShutdown_refusesNewStreams() {
    FakeChannel before = subscribe(1, DOMAIN, false, Set.of(10L));
    hub.closeAll();
    assertTrue(before.closed);

    FakeChannel after = new FakeChannel();
    assertFalse(hub.subscribe(1, SESSION, DOMAIN, false, true, Map.of(), after, LATER));
    assertTrue(after.closed);
    assertEquals(0, hub.streamCount());
  }

  @Test
  void overTheGlobalCap_refusesNewcomers_butLetsAKnownPersonReplaceHerOldest() {
    hub.maxStreams = 2;
    subscribe(1, DOMAIN, false, Set.of());
    subscribe(2, DOMAIN, false, Set.of());

    assertFalse(hub.canAccept(3));
    FakeChannel refused = new FakeChannel();
    assertFalse(hub.subscribe(3, SESSION, DOMAIN, false, true, Map.of(), refused, LATER));
    assertTrue(refused.closed);

    assertTrue(hub.canAccept(1));
    assertEquals(2, hub.streamCount());
  }

  /** One's own reading mark, moved on another device: nobody else hears of it, no application. */
  @Test
  void aReadingMark_goesToItsOwnerOnly() {
    FakeChannel owner = subscribe(1, DOMAIN, false, Set.of(10L));
    FakeChannel other = subscribe(2, DOMAIN, true, Set.of(10L));
    FakeChannel application = new FakeChannel();
    hub.subscribe(1, SESSION, DOMAIN, false, false, Map.of(), application, LATER);

    hub.dispatchMessage(new MessageSignal(DOMAIN, 5L, null, 1L));

    assertEquals(1, owner.events.size());
    assertTrue(owner.events.getFirst().startsWith("message|"), owner.events.getFirst());
    assertTrue(other.events.isEmpty());
    assertTrue(application.events.isEmpty());
  }
}
