package fr.pedalons.service.messaging;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.messaging.ConversationMember;
import fr.pedalons.domain.messaging.Message;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.messaging.request.ConversationNotificationsRequest;
import fr.pedalons.dto.messaging.response.ConversationDto;
import fr.pedalons.dto.messaging.response.ConversationListResponse;
import fr.pedalons.dto.messaging.response.MessageDto;
import fr.pedalons.dto.messaging.response.RideConversationsDto;
import fr.pedalons.dto.messaging.response.RideConversationsDto.GroupConversationDto;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.repository.messaging.ConversationMemberRepository;
import fr.pedalons.repository.messaging.ConversationRepository;
import fr.pedalons.repository.messaging.MessageRepository;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.messaging.ConversationAccess.Listed;
import fr.pedalons.service.ride.RideService;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.team.TeamService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * The conversations themselves: the caller's list, those of a ride, their settings
 * (docs/LEDGER_*.md MSG-2). The messages are {@link MessageService}'s.
 */
@ApplicationScoped
public class ConversationService {

  /** A ride over leaves the list after this long without a message; its page still shows it. */
  static final Duration LISTED_AFTER = Duration.ofDays(15);

  static final int LIST_LIMIT = 200;

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject ConversationAccess access;
  @Inject ConversationAudience audience;
  @Inject ConversationRepository conversationRepository;
  @Inject ConversationMemberRepository memberRepository;
  @Inject MessageRepository messageRepository;
  @Inject MessageService messageService;
  @Inject MessageWriter writer;
  @Inject UserTeamRepository userTeamRepository;
  @Inject TeamService teamService;
  @Inject RideService rideService;

  /** The conversations the caller reads, the most recently written first. */
  @Logged
  @Transactional
  public ConversationListResponse list() {
    Set<Long> teamIds = new HashSet<>();
    Long pinned = pedalonsContext.getPinnedTeamIdNullable();
    if (!pedalonsContext.getDomain().isMessagingSuspended() && !pedalonsContext.isDelegated()) {
      userTeamRepository
          .findByUserAndDomainWithTeam(pedalonsContext.getUserId(), pedalonsContext.getDomainId())
          .forEach(membership -> {
            Team team = membership.getTeam();
            if (team.isMessagingEnabled() && (pinned == null || pinned.equals(team.getId()))) {
              teamIds.add(team.getId());
            }
          });
    }
    List<Listed> listed =
        access.listReadable(
            conversationRepository.findOnRecentRides(
                pedalonsContext.getDomainId(),
                teamIds,
                Instant.now().minus(LISTED_AFTER),
                LIST_LIMIT));
    Map<Long, Message> last =
        messageRepository.findLast(listed.stream().map(Listed::conversation).toList());
    Map<Long, MessageDto> lastDtos = lastMessages(listed, last);
    List<ConversationDto> items = new ArrayList<>();
    long unread = 0;
    boolean otherUnread = false;
    for (Listed one : listed) {
      ConversationDto dto = toDto(one, null, lastDtos.get(one.conversation().id()));
      items.add(dto);
      if (dto.followed()) {
        unread += dto.unread();
      } else if (dto.unread() > 0) {
        otherUnread = true;
      }
    }
    return new ConversationListResponse(!teamIds.isEmpty(), unread, otherUnread, items);
  }

  private Map<Long, MessageDto> lastMessages(List<Listed> listed, Map<Long, Message> last) {
    Map<Long, ReadableConversation> conversations = new HashMap<>();
    listed.forEach(one -> conversations.put(one.conversation().id(), one.conversation()));
    Map<Long, MessageDto> dtos = new HashMap<>();
    messageService
        .viewsOf(conversations, last)
        .forEach((conversationId, view) -> dtos.put(conversationId, MessageDto.from(view)));
    return dtos;
  }

  /** One conversation, with how many people read it. */
  @Logged
  @Transactional
  public ConversationDto get(Long conversationId) {
    return dto(access.requireReadable(conversationId));
  }

  /**
   * The conversations of a ride, for its page. Six queries, whatever its number of groups.
   *
   * @throws ConversationNotFoundException when the caller is not in the team, or it has no messaging
   */
  @Logged
  @Transactional
  public RideConversationsDto ofRide(String teamSlug, String rideSlug) {
    Ride ride = findRide(teamSlug, rideSlug);
    TeamRole role = Objects.requireNonNull(pedalonsContext.teamRole(ride.getTeam().getId()));
    Long userId = pedalonsContext.getUserId();
    ConversationAudience.People people = audience.ofRide(ride);
    ConversationDto discussion = null;
    Map<Long, ConversationDto> channels = new HashMap<>();
    for (Listed one : access.listReadable(conversationRepository.findByTeamEntity(ride.getId()))) {
      Conversation conversation = one.conversation().conversation();
      Long groupId = conversation.getRideGroupId();
      if (groupId != null) {
        channels.put(groupId, toDto(one, people.readersOfGroup(groupId).size(), null));
      } else if (conversation.getReadPolicy() == ConversationReadPolicy.TEAM) {
        discussion = toDto(one, people.roles().size(), null);
      }
    }
    boolean takesMessages = ConversationAccess.takesMessages(ride);
    List<GroupConversationDto> groups = new ArrayList<>();
    for (RideGroup group : conversationRepository.findRideGroups(List.of(ride.getId())).values()) {
      Set<Long> readers = people.readersOfGroup(group.getId());
      boolean readable = readers.contains(userId);
      groups.add(
          new GroupConversationDto(
              TsidUtils.toString(group.getId()),
              readable,
              channels.get(group.getId()),
              takesMessages
                  && (role.isOrganizer() || userId.equals(people.leaders().get(group.getId()))),
              readable ? readers.size() : null));
    }
    return new RideConversationsDto(discussion, takesMessages, people.roles().size(), groups);
  }

  /**
   * Opens the discussion of a ride, by anyone in the team, or the channel of one of its groups, by
   * its captain or an organizer. Already open, it is returned as it is.
   */
  @Logged
  @Transactional
  public ConversationDto open(String teamSlug, String rideSlug, @Nullable String groupId) {
    Ride ride = findRide(teamSlug, rideSlug);
    if (!ConversationAccess.takesMessages(ride)) {
      throw new ForbiddenException();
    }
    Conversation wanted;
    if (groupId == null) {
      wanted = Conversation.ofContext(ride, null, ConversationReadPolicy.TEAM);
    } else {
      Long id = TsidUtils.toLong(groupId);
      RideGroup group = conversationRepository.findRideGroups(List.of(ride.getId())).get(id);
      if (group == null) {
        throw new ConversationNotFoundException();
      }
      TeamRole role = pedalonsContext.teamRole(ride.getTeam().getId());
      User leader = group.effectiveLeader();
      boolean leads = leader != null && leader.getId().equals(pedalonsContext.getUserId());
      if (!leads && (role == null || !role.isOrganizer())) {
        throw new ForbiddenException();
      }
      wanted = Conversation.ofContext(ride, id, ConversationReadPolicy.REGISTERED);
    }
    Conversation conversation = conversationRepository.getOrCreate(wanted);
    ReadableConversation readable = access.requireReadable(conversation.getId());
    if (conversation.getLastRev() == 0) {
      // Those with the page open learn that there is something to join.
      writer.signal(readable, 0);
    }
    return dto(readable);
  }

  /** What the caller wants pushed of this conversation. */
  @Logged
  @Transactional
  public ConversationDto setNotifications(
      Long conversationId, ConversationNotificationsRequest request) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    Long userId = pedalonsContext.getUserId();
    // Creates the row on a first visit, and moves nothing.
    memberRepository.advanceLastRead(conversation, userId, 0);
    memberRepository
        .findByConversationAndUser(conversationId, userId)
        .orElseThrow()
        .changeNotifications(request.level(), request.mutedUntil());
    return dto(conversation);
  }

  /** Closes the conversation to new messages, or opens it again. Its organizers only. */
  @Logged
  @Transactional
  public ConversationDto setOpen(Long conversationId, boolean open) {
    ReadableConversation conversation = access.requireReadable(conversationId);
    if (!conversation.isOrganizer()) {
      throw new ForbiddenException();
    }
    conversationRepository.lock(conversation);
    conversation
        .conversation()
        .changeState(open ? ConversationState.OPEN : ConversationState.LOCKED);
    conversationRepository.flush();
    writer.signal(conversation, conversationRepository.advanceForChange(conversation));
    return dto(access.requireReadable(conversationId));
  }

  /** The ride, for a member of its team, where the team has messaging and the ride is published. */
  private Ride findRide(String teamSlug, String rideSlug) {
    Team team = teamService.getTeam(teamSlug);
    TeamRole role = pedalonsContext.teamRole(team.getId());
    if (role == null
        || pedalonsContext.isDelegated()
        || !team.isMessagingEnabled()
        || pedalonsContext.getDomain().isMessagingSuspended()) {
      throw new ConversationNotFoundException();
    }
    Ride ride = rideService.findBySlug(team, rideSlug);
    if (ride.getStatus() == Status.DRAFT || !ConversationAccess.isOpen(ride, role)) {
      throw new ConversationNotFoundException();
    }
    return ride;
  }

  private ConversationDto dto(ReadableConversation readable) {
    Conversation conversation = readable.conversation();
    // Through the same path as a list, so that what is followed has one definition.
    Listed listed =
        access.listReadable(List.of(conversation)).stream()
            .findFirst()
            .orElseThrow(ConversationNotFoundException::new);
    return toDto(listed, audience.readersOf(conversation).size(), null);
  }

  private ConversationDto toDto(
      Listed listed, @Nullable Integer readerCount, @Nullable MessageDto lastMessage) {
    ReadableConversation readable = listed.conversation();
    Conversation conversation = readable.conversation();
    // Lot 1 has no other kind (docs/LEDGER_*.md MSG-2): a channel of a team will need its own.
    TeamEntity ride = conversation.getTeamEntity();
    Team team = conversation.getTeam();
    if (ride == null || team == null) {
      throw new ConversationNotFoundException();
    }
    ConversationMember member = listed.member();
    long read =
        Math.max(member == null ? 0 : member.getLastReadSeq(), conversation.getInitialSeq());
    RideGroup group = listed.group();
    Long groupId = conversation.getRideGroupId();
    return new ConversationDto(
        TsidUtils.toString(readable.id()),
        team.getSlug(),
        team.getName(),
        ride.getSlug(),
        ride.getName(),
        ride.getDateTime(),
        groupId == null ? null : TsidUtils.toString(groupId),
        group == null ? null : group.getName(),
        conversation.getReadPolicy(),
        readerCount,
        conversation.getState(),
        readable.isWritable(),
        readable.isOrganizer(),
        conversation.getLastSeq(),
        conversation.getLastRev(),
        read,
        Math.max(0, conversation.getLastSeq() - Math.max(read, conversation.getFirstSeq() - 1)),
        listed.followed(),
        MessagePushQueue.level(conversation, listed.followed(), member),
        member == null ? null : member.getMutedUntil(),
        conversation.getLastMessageAt(),
        lastMessage);
  }
}
