package fr.pedalons.service.messaging;

import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.messaging.ConversationMember;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ConversationMembership;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.repository.messaging.ConversationMemberRepository;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.ride.RideParticipationRepository;
import fr.pedalons.repository.trip.TripParticipationRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.hibernate.Hibernate;
import org.jspecify.annotations.Nullable;

/**
 * Who reads and who writes a conversation: the only class that answers, and the only maker of the
 * {@link ReadableConversation} the messages are read with (docs/LEDGER_*.md MSG-1).
 *
 * <p>Asked again on every request, from the roles and registrations of the moment: leaving a team
 * or a group closes its conversations at once, with no list to bring up to date.
 *
 * <p>Rules that must not be softened:
 *
 * <ul>
 *   <li><b>no platform administrator bypass</b>: nothing here asks for it to read. An administrator
 *       reads what their own role in a team, or their own invitation, opens to them;
 *   <li><b>no application and no device</b>, whatever its scopes: member sessions only. The one
 *       exception is the discussion of a ride read as its comments ({@link #findRideDiscussion}),
 *       which applications already could;
 *   <li>only where messaging is on: the team has it, and the site has not suspended it;
 *   <li>on a team's own domain, that team's conversations and nothing else;
 *   <li>a refusal to read is a conversation that does not exist, never a 403.
 * </ul>
 */
@ApplicationScoped
public class ConversationAccess {

  /** How long after its end a ride's or a trip's conversations still take messages. */
  public static final Duration WRITABLE_AFTER_END = Duration.ofDays(30);

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject ConversationRepository conversationRepository;
  @Inject ConversationMemberRepository memberRepository;
  @Inject RideParticipationRepository rideParticipationRepository;
  @Inject TripParticipationRepository tripParticipationRepository;
  @Inject EntityManager em;

  /** What was found while deciding to let someone read, and that deciding to write needs. */
  private record Reader(
      @Nullable TeamRole role, @Nullable ConversationMember member, boolean contextGone) {

    boolean isOrganizer() {
      return role != null && role.isOrganizer();
    }
  }

  /** Where what the rules need is read: a query each, or loaded at once for a list. */
  private interface Facts {
    @Nullable RideGroup group(Long groupId);

    @Nullable ConversationMember member(Conversation conversation);

    boolean isRegistered(User user, TeamEntity entity, @Nullable RideGroup group);
  }

  private final Facts queried =
      new Facts() {
        @Override
        public @Nullable RideGroup group(Long groupId) {
          return em.find(RideGroup.class, groupId);
        }

        @Override
        public @Nullable ConversationMember member(Conversation conversation) {
          return memberRepository
              .findByConversationAndUser(conversation.getId(), pedalonsContext.getUserId())
              .orElse(null);
        }

        @Override
        public boolean isRegistered(User user, TeamEntity entity, @Nullable RideGroup group) {
          return ConversationAccess.this.isRegistered(user, entity, group);
        }
      };

  /** @throws ConversationNotFoundException when the caller may not read it, or it does not exist */
  public ReadableConversation requireReadable(Long conversationId) {
    Conversation conversation = find(conversationId);
    return readable(conversation, reader(conversation, queried, false));
  }

  /**
   * One conversation of the caller's list.
   *
   * @param followed on a ride they are registered to or lead: what counts on their badge
   * @param member how far they read and what they want pushed; null before their first visit
   */
  public record Listed(
      ReadableConversation conversation,
      @Nullable RideGroup group,
      boolean followed,
      @Nullable ConversationMember member) {}

  /**
   * Those of these conversations on rides that the caller reads, in the same order. Three queries
   * whatever their number, the caller's roles apart, and the same rules as one at a time.
   */
  public List<Listed> listReadable(List<Conversation> conversations) {
    User user = pedalonsContext.getUser();
    Set<Long> teamIds = new HashSet<>();
    Set<Long> rideIds = new HashSet<>();
    Set<Long> ids = new HashSet<>();
    for (Conversation conversation : conversations) {
      ids.add(conversation.getId());
      Team team = conversation.getTeam();
      TeamEntity entity = conversation.getTeamEntity();
      if (team != null) {
        teamIds.add(team.getId());
      }
      if (entity != null) {
        rideIds.add(entity.getId());
      }
    }
    pedalonsContext.teamRoles(teamIds);
    Map<Long, Long> registeredGroups =
        rideParticipationRepository.findRegisteredGroupIdsByRideIds(user.getId(), rideIds);
    Map<Long, RideGroup> groups = conversationRepository.findRideGroups(rideIds);
    Map<Long, ConversationMember> members = memberRepository.findByUser(user.getId(), ids);
    Facts loaded =
        new Facts() {
          @Override
          public @Nullable RideGroup group(Long groupId) {
            return groups.get(groupId);
          }

          @Override
          public @Nullable ConversationMember member(Conversation conversation) {
            return members.get(conversation.getId());
          }

          @Override
          public boolean isRegistered(User user, TeamEntity entity, @Nullable RideGroup group) {
            Long registeredIn = registeredGroups.get(entity.getId());
            return group == null
                ? registeredIn != null
                : group.getId().equals(registeredIn) || isLeader(user, group);
          }
        };
    List<Listed> listed = new ArrayList<>();
    for (Conversation conversation : conversations) {
      Reader reader;
      try {
        reader = reader(conversation, loaded, false);
      } catch (ConversationNotFoundException e) {
        continue;
      }
      TeamEntity entity = conversation.getTeamEntity();
      Long groupId = conversation.getRideGroupId();
      RideGroup group = groupId == null ? null : groups.get(groupId);
      boolean followed =
          entity != null
              && (groupId == null
                  ? loaded.isRegistered(user, entity, null)
                      || groups.values().stream()
                          .anyMatch(
                              g -> g.getRide().getId().equals(entity.getId()) && isLeader(user, g))
                  : group != null && loaded.isRegistered(user, entity, group));
      listed.add(
          new Listed(
              readable(conversation, reader), group, followed, members.get(conversation.getId())));
    }
    return listed;
  }

  /**
   * The discussion of a ride for the comments' endpoints, which applications call with the scopes
   * their own filter checked (docs/LEDGER_*.md MSG-2). Never the channel of a group. Empty while
   * nobody wrote in it, or when the caller does not read it.
   */
  public Optional<ReadableConversation> findRideDiscussion(Ride ride) {
    return conversationRepository
        .findByNaturalKey(pedalonsContext.getDomainId(), Conversation.discussionKey(ride))
        .flatMap(conversation -> {
          try {
            return Optional.of(readable(conversation, reader(conversation, queried, true)));
          } catch (ConversationNotFoundException e) {
            return Optional.empty();
          }
        });
  }

  /** {@link #findRideDiscussion}, to write in it: created when nobody did yet. */
  public WritableConversation requireWritableRideDiscussion(Ride ride) {
    Conversation conversation =
        conversationRepository.getOrCreate(
            Conversation.ofContext(ride, null, ConversationReadPolicy.TEAM));
    return writable(readable(conversation, reader(conversation, queried, true)));
  }

  /**
   * @throws ConversationNotFoundException when the caller may not even read it
   * @throws ForbiddenException when they read it but do not write in it
   */
  public WritableConversation requireWritable(Long conversationId) {
    Conversation conversation = find(conversationId);
    return writable(readable(conversation, reader(conversation, queried, false)));
  }

  private static WritableConversation writable(ReadableConversation readable) {
    if (!readable.isWritable()) {
      throw new ForbiddenException();
    }
    return new WritableConversation(readable);
  }

  private Conversation find(Long conversationId) {
    return conversationRepository
        .findByDomainAndId(pedalonsContext.getDomainId(), conversationId)
        .orElseThrow(ConversationNotFoundException::new);
  }

  private ReadableConversation readable(Conversation conversation, Reader reader) {
    ConversationMember member = reader.member();
    return new ReadableConversation(
        conversation,
        member == null ? 1 : member.getVisibleFromSeq(),
        reader.isOrganizer(),
        mayWrite(conversation, reader));
  }

  /** The caller as a reader of this conversation; throws when they are not one. */
  private Reader reader(Conversation conversation, Facts facts, boolean asComments) {
    User user = pedalonsContext.getUserNullable();
    if (user == null || (pedalonsContext.isDelegated() && !asComments)) {
      throw new ConversationNotFoundException();
    }
    if (!isMessagingOn(conversation)) {
      throw new ConversationNotFoundException();
    }
    Team team = conversation.getTeam();
    Long pinnedTeamId = pedalonsContext.getPinnedTeamIdNullable();
    if (pinnedTeamId != null && (team == null || !pinnedTeamId.equals(team.getId()))) {
      throw new ConversationNotFoundException();
    }
    TeamRole role = null;
    if (team != null) {
      role = team.isDeleted() ? null : pedalonsContext.teamRole(team.getId());
      if (role == null) {
        throw new ConversationNotFoundException();
      }
    }
    boolean listedOnly = isListedOnly(conversation.getReadPolicy());
    ConversationMember member = listedOnly ? facts.member(conversation) : null;
    TeamEntity entity = conversation.getTeamEntity();
    if (entity != null && !isOpen(entity, role)) {
      throw new ConversationNotFoundException();
    }
    RideGroup group = groupOf(conversation, facts);
    boolean groupGone = conversation.getRideGroupId() != null && group == null;
    Reader reader = new Reader(role, member, groupGone);

    boolean reads =
        switch (conversation.getReadPolicy()) {
          case TEAM -> role != null;
          case ORGANIZERS -> reader.isOrganizer();
          case ADMINS -> role != null && role.isAdmin();
          case REGISTERED ->
              reader.isOrganizer()
                  || (!groupGone && entity != null && facts.isRegistered(user, entity, group));
          case MEMBERS, DOMAIN -> member != null && isJoined(member);
        };
    if (!reads) {
      throw new ConversationNotFoundException();
    }
    return reader;
  }

  private boolean mayWrite(Conversation conversation, Reader reader) {
    if (conversation.getState() != ConversationState.OPEN || reader.contextGone()) {
      return false;
    }
    TeamEntity entity = conversation.getTeamEntity();
    if (entity != null && isLongOver(entity)) {
      return false;
    }
    TeamRole role = reader.role();
    return switch (conversation.getWritePolicy()) {
      case READERS -> true;
      case ORGANIZERS -> reader.isOrganizer();
      // A channel of the site has no team to be an administrator of: the platform's own, who still
      // had to join it to read it.
      case ADMINS ->
          conversation.getTeam() == null
              ? pedalonsContext.isPlatformAdmin()
              : role != null && role.isAdmin();
      case MANAGERS ->
          reader.member() != null
              && reader.member().getMembership() == ConversationMembership.MANAGER;
    };
  }

  /** Whether anything of it is served: its team has messaging, and the site did not suspend it. */
  static boolean isMessagingOn(Conversation conversation) {
    Team team = conversation.getTeam();
    return !conversation.getDomain().isMessagingSuspended()
        && (team == null || team.isMessagingEnabled());
  }

  /** Whether a published ride or trip still takes messages, a decision about them aside. */
  static boolean takesMessages(TeamEntity entity) {
    return !isLongOver(entity);
  }

  private static boolean isLongOver(TeamEntity entity) {
    Instant end = entity.getEndDateTime();
    return (end == null ? entity.getDateTime() : end)
        .plus(WRITABLE_AFTER_END)
        .isBefore(Instant.now());
  }

  /** Where being listed is the right to read, rather than a bookmark. */
  private static boolean isListedOnly(ConversationReadPolicy policy) {
    return policy == ConversationReadPolicy.MEMBERS || policy == ConversationReadPolicy.DOMAIN;
  }

  private static boolean isJoined(ConversationMember member) {
    ConversationMembership membership = member.getMembership();
    return membership != null && membership.isJoined();
  }

  /**
   * A draft or a deleted ride closes its conversations to everyone, a cancelled one keeps them open
   * (people make other plans there); one hidden by reports is left to the organizers, as itself.
   */
  static boolean isOpen(TeamEntity context, @Nullable TeamRole role) {
    TeamEntity entity = Hibernate.unproxy(context, TeamEntity.class);
    if (entity.isDeleted()) {
      return false;
    }
    if (entity instanceof TripStage stage) {
      return isOpen(stage.getTrip(), role);
    }
    if (entity.getStatus() == Status.DRAFT) {
      return false;
    }
    return entity.getModerationHiddenAt() == null || (role != null && role.isOrganizer());
  }

  private @Nullable RideGroup groupOf(Conversation conversation, Facts facts) {
    Long groupId = conversation.getRideGroupId();
    TeamEntity entity = conversation.getTeamEntity();
    if (groupId == null || entity == null) {
      return null;
    }
    return Optional.ofNullable(facts.group(groupId))
        .filter(group -> group.getRide().getId().equals(entity.getId()))
        .orElse(null);
  }

  private boolean isRegistered(User user, TeamEntity context, @Nullable RideGroup group) {
    if (group != null) {
      return isLeader(user, group)
          || rideParticipationRepository
              .findByUserAndGroup(user.getId(), group.getId())
              .isPresent();
    }
    TeamEntity entity = Hibernate.unproxy(context, TeamEntity.class);
    return switch (entity) {
      case Ride ride ->
          rideParticipationRepository.findByUserAndRide(user.getId(), ride.getId()).isPresent();
      case Trip trip -> isRegistered(user, trip);
      case TripStage stage -> isRegistered(user, stage.getTrip());
      default -> false;
    };
  }

  private static boolean isLeader(User user, RideGroup group) {
    User leader = group.effectiveLeader();
    return leader != null && leader.getId().equals(user.getId());
  }

  private boolean isRegistered(User user, Trip trip) {
    return tripParticipationRepository.findByUserAndTrip(user.getId(), trip.getId()).isPresent();
  }
}
