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
import java.util.Optional;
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
 *   <li><b>no application and no device</b>, whatever its scopes: member sessions only;
 *   <li>on a team's own domain, that team's conversations and nothing else;
 *   <li>a refusal to read is a conversation that does not exist, never a 403.
 * </ul>
 */
@ApplicationScoped
public class ConversationAccess {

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

  /** @throws ConversationNotFoundException when the caller may not read it, or it does not exist */
  public ReadableConversation requireReadable(Long conversationId) {
    Conversation conversation = find(conversationId);
    return readable(conversation, reader(conversation));
  }

  /**
   * @throws ConversationNotFoundException when the caller may not even read it
   * @throws ForbiddenException when they read it but do not write in it
   */
  public WritableConversation requireWritable(Long conversationId) {
    Conversation conversation = find(conversationId);
    Reader reader = reader(conversation);
    ReadableConversation readable = readable(conversation, reader);
    if (!mayWrite(conversation, reader)) {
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
    return new ReadableConversation(conversation, member == null ? 1 : member.getVisibleFromSeq());
  }

  /** The caller as a reader of this conversation; throws when they are not one. */
  private Reader reader(Conversation conversation) {
    User user = pedalonsContext.getUserNullable();
    if (user == null || pedalonsContext.isDelegated()) {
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
    ConversationMember member =
        listedOnly
            ? memberRepository
                .findByConversationAndUser(conversation.getId(), user.getId())
                .orElse(null)
            : null;
    TeamEntity entity = conversation.getTeamEntity();
    if (entity != null && !isOpen(entity, role)) {
      throw new ConversationNotFoundException();
    }
    RideGroup group = groupOf(conversation);
    boolean groupGone = conversation.getRideGroupId() != null && group == null;
    Reader reader = new Reader(role, member, groupGone);

    boolean reads =
        switch (conversation.getReadPolicy()) {
          case TEAM -> role != null;
          case ORGANIZERS -> reader.isOrganizer();
          case ADMINS -> role != null && role.isAdmin();
          case REGISTERED ->
              reader.isOrganizer()
                  || (!groupGone && entity != null && isRegistered(user, entity, group));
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
  private static boolean isOpen(TeamEntity context, @Nullable TeamRole role) {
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

  private @Nullable RideGroup groupOf(Conversation conversation) {
    Long groupId = conversation.getRideGroupId();
    TeamEntity entity = conversation.getTeamEntity();
    if (groupId == null || entity == null) {
      return null;
    }
    return Optional.ofNullable(em.find(RideGroup.class, groupId))
        .filter(group -> group.getRide().getId().equals(entity.getId()))
        .orElse(null);
  }

  private boolean isRegistered(User user, TeamEntity context, @Nullable RideGroup group) {
    if (group != null) {
      User leader = group.effectiveLeader();
      return (leader != null && leader.getId().equals(user.getId()))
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

  private boolean isRegistered(User user, Trip trip) {
    return tripParticipationRepository.findByUserAndTrip(user.getId(), trip.getId()).isPresent();
  }
}
