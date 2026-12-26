package fr.pedalons.service.change;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.dto.changes.response.ChangeEventDto;
import fr.pedalons.dto.changes.response.MessageEventDto;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.messaging.ConversationAudience;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.runtime.ShutdownDelayInitiatedEvent;
import io.quarkus.runtime.ShutdownEvent;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import tools.jackson.databind.ObjectMapper;

/**
 * The open client streams of this backend, and who gets which signal (docs/LEDGER_*.md API-243).
 *
 * <p><b>Who receives what.</b> A signal goes only to streams of its own domain. A preview signal
 * goes to its owner alone. A team signal goes to the members of that team and to platform
 * administrators: the same {@code member || platformAdmin} rule as {@code MemberNamesVisibility}
 * (a membership is a {@code UserTeam} row, a pending invitation is not one). The signal carries no
 * name, author or content, only {@code type, team, slug, id, natures}.
 *
 * <p><b>Messages</b> follow neither rule (docs/LEDGER_*.md MSG-2): their signal goes to those who
 * read the conversation at that moment, asked of {@link ConversationAudience} — a platform
 * administrator gets none for being one — and never to the stream of an application or a device.
 *
 * <p><b>Team lists are cached.</b> A stream's teams are read when it opens and re-read every 60 s
 * by {@link #reloadTeams()}, in one grouped query for all streams. A member removed from a team
 * can therefore still receive that team's signals (type, slug, natures; never content) for up to
 * 60 s, and a new member starts receiving after at most 60 s (or at their next connection).
 *
 * <p><b>A stream ends with its session.</b> The session is checked when the stream opens, like that
 * of any request, then every 10 s by {@link #closeEndedSessions()}, in one grouped query for all
 * streams: a stream whose session is revoked, expired or deleted is closed within about 10 s, and
 * the other sessions of the same person keep theirs (docs/LEDGER_*.md API-274).
 *
 * <p><b>Drafts.</b> A draft (status {@code DRAFT}) is hidden from plain members by the REST API, so
 * its signals go to organisers, administrators of the team and platform administrators only; the
 * one exception is a {@code STATUS} signal, so that a member is told when content goes back to
 * draft and leaves their lists.
 *
 * <p><b>Limits.</b> 10 streams per person, and {@code pedalons.changes.max-streams} (5000) on this
 * backend; beyond it a new stream is refused (the endpoint answers 503 and the client falls back
 * to polling). The streams are closed as soon as the shutdown drain starts, not at the end of it:
 * an open stream would otherwise count as a request in flight for the whole graceful-shutdown
 * timeout.
 *
 * <p><b>Threads.</b> {@link #dispatch} is called from the listener thread, the schedulers from
 * theirs, the endpoint from a request thread: the state is concurrent, and sends on one stream are
 * serialised on its {@link Subscription}. Sends are asynchronous; a failed send or a closed channel
 * drops the stream.
 */
@ApplicationScoped
public class ChangeHub {

  private static final Logger LOG = Logger.getLogger(ChangeHub.class);

  /** Streams one person may hold open on this backend; the oldest is closed beyond it. */
  static final int MAX_STREAMS_PER_USER = 10;

  @Inject ObjectMapper objectMapper;
  @Inject UserTeamRepository userTeamRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject ConversationAudience conversationAudience;

  @ConfigProperty(name = "pedalons.changes.max-streams", defaultValue = "5000")
  int maxStreams = 5000;

  private final Map<Long, Subscription> subscriptions = new ConcurrentHashMap<>();

  /** Streams of each person, oldest first; guarded by {@code this}. */
  private final Map<Long, Deque<Subscription>> byUser = new HashMap<>();

  private volatile boolean closing;
  private final AtomicLong sequence = new AtomicLong();

  /** One open stream. */
  static final class Subscription {
    final long seq;
    final long userId;
    final long sessionId;
    final long domainId;
    final boolean platformAdmin;

    /** Opened by the member's own session, not by an application or a device. */
    final boolean member;

    final Instant expiresAt;
    final SseChannel channel;
    volatile Map<Long, TeamRole> roles;

    /** Per stream, so an id says nothing of the traffic of other streams or domains. */
    final AtomicLong eventIds = new AtomicLong();

    Subscription(
        long seq,
        long userId,
        long sessionId,
        long domainId,
        boolean platformAdmin,
        boolean member,
        Map<Long, TeamRole> roles,
        SseChannel channel,
        Instant expiresAt) {
      this.seq = seq;
      this.userId = userId;
      this.sessionId = sessionId;
      this.domainId = domainId;
      this.platformAdmin = platformAdmin;
      this.member = member;
      this.roles = Map.copyOf(roles);
      this.channel = channel;
      this.expiresAt = expiresAt;
    }
  }

  /** Whether a stream of this person would be accepted right now (the endpoint answers 503 if not). */
  public boolean canAccept(long userId) {
    if (closing) {
      return false;
    }
    if (subscriptions.size() < maxStreams) {
      return true;
    }
    synchronized (this) {
      Deque<Subscription> mine = byUser.get(userId);
      return mine != null && !mine.isEmpty();
    }
  }

  /**
   * Registers a stream and sends its opening {@code : ok} comment. At the 11th stream of a person,
   * the oldest one is closed. The stream is refused (closed, {@code false}) while the backend is
   * shutting down, or when it is full and this person has no stream to replace.
   *
   * @param sessionId the session the access token names: the stream is closed once it has ended
   * @param member whether the session is the member's own, the only ones told of messages
   * @param expiresAt the access token's expiry: the stream is closed then, and the client comes
   *     back with a fresh token
   */
  public boolean subscribe(
      long userId,
      long sessionId,
      long domainId,
      boolean platformAdmin,
      boolean member,
      Map<Long, TeamRole> roles,
      SseChannel channel,
      Instant expiresAt) {
    Subscription added =
        new Subscription(
            sequence.incrementAndGet(),
            userId,
            sessionId,
            domainId,
            platformAdmin,
            member,
            roles,
            channel,
            expiresAt);
    List<Subscription> evicted = new ArrayList<>();
    synchronized (this) {
      Deque<Subscription> mine = byUser.computeIfAbsent(userId, k -> new ArrayDeque<>());
      boolean refused = closing || (subscriptions.size() >= maxStreams && mine.isEmpty());
      if (refused) {
        if (mine.isEmpty()) {
          byUser.remove(userId);
        }
      } else {
        mine.addLast(added);
        while (mine.size() > MAX_STREAMS_PER_USER) {
          evicted.add(mine.pollFirst());
        }
        evicted.forEach(s -> subscriptions.remove(s.seq));
        subscriptions.put(added.seq, added);
      }
      if (refused) {
        closeQuietly(channel);
        return false;
      }
    }
    evicted.forEach(s -> closeQuietly(s.channel));
    sendComment(added, "ok");
    return true;
  }

  /** Delivers one notification to the streams that may see it. */
  public void dispatch(ChangeNotification notification) {
    String data = null;
    for (Subscription s : subscriptions.values()) {
      if (!receives(s, notification)) {
        continue;
      }
      if (data == null) {
        data = toJson(notification);
      }
      send(s, "change", data);
    }
  }

  /** Tells of a message those who read its conversation, or of a reading mark its owner. */
  public void dispatchMessage(MessageSignal signal) {
    List<Subscription> candidates =
        subscriptions.values().stream()
            .filter(s -> s.member && s.domainId == signal.domainId())
            .toList();
    if (candidates.isEmpty()) {
      return;
    }
    Long owner = signal.userId();
    Set<Long> receivers =
        owner != null
            ? Set.of(owner)
            : QuarkusTransaction.requiringNew()
                .call(() -> conversationAudience.readersOf(signal.conversationId()));
    String data =
        objectMapper.writeValueAsString(
            new MessageEventDto(TsidUtils.toString(signal.conversationId()), signal.rev()));
    for (Subscription s : candidates) {
      if (receivers.contains(s.userId)) {
        send(s, "message", data);
      }
    }
  }

  static boolean receives(Subscription s, ChangeNotification n) {
    if (s.domainId != n.domainId()) {
      return false;
    }
    if (n.type() == ChangeType.PREVIEW) {
      return n.ownerUserId() != null && n.ownerUserId() == s.userId;
    }
    Long teamId = n.teamId();
    if (teamId == null) {
      return false;
    }
    if (s.platformAdmin) {
      return true;
    }
    TeamRole role = s.roles.get(teamId);
    if (role == null) {
      return false;
    }
    // A draft is not listed for plain members: do not reveal that it exists (or its slug), except
    // when it just stopped being visible to them.
    boolean draft = "DRAFT".equals(n.status());
    return !draft || role.isOrganizer() || n.natures().contains(ChangeNature.STATUS);
  }

  /** Tells every stream that signals may have been lost: the client reads everything again. */
  public void resync() {
    for (Subscription s : subscriptions.values()) {
      send(s, "resync", "{}");
    }
  }

  public int streamCount() {
    return subscriptions.size();
  }

  private String toJson(ChangeNotification n) {
    ChangeEventDto dto =
        new ChangeEventDto(
            n.type().name(),
            n.teamSlug(),
            n.slug(),
            n.id(),
            n.natures().stream().map(Enum::name).sorted().toList(),
            n.previousSlug());
    return objectMapper.writeValueAsString(dto);
  }

  private void send(Subscription s, String event, String data) {
    try {
      synchronized (s) {
        s.channel
            .send(event, Long.toString(s.eventIds.incrementAndGet()), data)
            .whenComplete((ok, error) -> {
              if (error != null) {
                LOG.debugf(error, "Change stream of user %d dropped: sending failed", s.userId);
                drop(s);
              }
            });
      }
    } catch (RuntimeException e) {
      drop(s);
    }
  }

  private void sendComment(Subscription s, String text) {
    try {
      synchronized (s) {
        s.channel
            .comment(text)
            .whenComplete((ok, error) -> {
              if (error != null) {
                drop(s);
              }
            });
      }
    } catch (RuntimeException e) {
      drop(s);
    }
  }

  private void drop(Subscription s) {
    forget(s);
    closeQuietly(s.channel);
  }

  private void forget(Subscription s) {
    synchronized (this) {
      subscriptions.remove(s.seq);
      Deque<Subscription> mine = byUser.get(s.userId);
      if (mine != null) {
        mine.remove(s);
        if (mine.isEmpty()) {
          byUser.remove(s.userId);
        }
      }
    }
  }

  private static void closeQuietly(SseChannel channel) {
    try {
      channel.close();
    } catch (RuntimeException e) {
      LOG.debug("Closing a change stream failed", e);
    }
  }

  /**
   * Keep-alive for the proxies, every 25 s, and the end of the streams whose token has expired
   * (the client reconnects with a refreshed one). Also forgets the channels already closed.
   */
  @Scheduled(
      every = "25s",
      identity = "change-stream-heartbeat",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void heartbeat() {
    Instant now = Instant.now();
    for (Subscription s : subscriptions.values()) {
      if (s.channel.isClosed() || !s.expiresAt.isAfter(now)) {
        drop(s);
      } else {
        sendComment(s, "ping");
      }
    }
  }

  /**
   * Closes the streams whose session has ended, however it did: a sign-out, a bulk revocation, a
   * deletion, or an expiry, which writes nothing.
   */
  @Scheduled(
      every = "10s",
      identity = "change-stream-sessions",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void closeEndedSessions() {
    closeEndedSessions(ids ->
        QuarkusTransaction.requiringNew().call(() -> authSessionRepository.findLiveIds(ids)));
  }

  /** The same, with the reading of the live sessions among those asked about. */
  void closeEndedSessions(Function<Set<Long>, Set<Long>> findLiveIds) {
    // One snapshot, as in reloadTeams(): a stream opened while the query runs is not judged on an
    // answer that did not ask about its session.
    List<Subscription> snapshot = new ArrayList<>(subscriptions.values());
    Set<Long> sessionIds = new HashSet<>();
    for (Subscription s : snapshot) {
      sessionIds.add(s.sessionId);
    }
    if (sessionIds.isEmpty()) {
      return;
    }
    Set<Long> live;
    try {
      live = findLiveIds.apply(sessionIds);
    } catch (RuntimeException e) {
      // Closing them all would bring every client back at once on a database already in trouble;
      // the token's expiry still ends each stream.
      LOG.warn("Reading the sessions of the change streams failed; keeping the streams open", e);
      return;
    }
    for (Subscription s : snapshot) {
      if (!live.contains(s.sessionId)) {
        drop(s);
      }
    }
  }

  /** Re-reads every stream's teams, in one query for all of them. */
  @Scheduled(
      every = "60s",
      identity = "change-stream-teams",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void reloadTeams() {
    // One snapshot: a stream opened while the query runs has just loaded its own teams and must
    // not be overwritten with the answer to a query that did not ask about its person.
    List<Subscription> snapshot = new ArrayList<>(subscriptions.values());
    Set<Long> userIds = new HashSet<>();
    for (Subscription s : snapshot) {
      userIds.add(s.userId);
    }
    if (userIds.isEmpty()) {
      return;
    }
    try {
      Map<Long, Map<Long, TeamRole>> roles =
          QuarkusTransaction.requiringNew()
              .call(() -> userTeamRepository.findMemberRolesByUsers(userIds));
      for (Subscription s : snapshot) {
        s.roles = Map.copyOf(roles.getOrDefault(s.userId, Map.of()));
      }
    } catch (RuntimeException e) {
      LOG.warn("Reloading the teams of the change streams failed; keeping the previous ones", e);
    }
  }

  /** The drain starts: close the streams now, they would otherwise hold the graceful shutdown. */
  void onShutdownDelay(@Observes ShutdownDelayInitiatedEvent event) {
    closeAll();
  }

  void onShutdown(@Observes ShutdownEvent event) {
    closeAll();
  }

  /** Closes every stream and refuses new ones: this backend is going away. */
  public void closeAll() {
    closing = true;
    List<Subscription> all;
    synchronized (this) {
      all = new ArrayList<>(subscriptions.values());
      subscriptions.clear();
      byUser.clear();
    }
    all.forEach(s -> closeQuietly(s.channel));
  }
}
