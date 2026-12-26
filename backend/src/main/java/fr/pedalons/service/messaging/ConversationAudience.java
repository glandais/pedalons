package fr.pedalons.service.messaging;

import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.repository.messaging.ConversationAudienceRepository;
import fr.pedalons.repository.messaging.ConversationAudienceRepository.Registration;
import fr.pedalons.repository.messaging.ConversationRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.hibernate.Hibernate;
import org.jspecify.annotations.Nullable;

/**
 * Everyone who reads a conversation, to tell them of a change and to say how many they are
 * (docs/LEDGER_*.md MSG-2). The same rules as {@link ConversationAccess}, asked the other way round
 * — not "may this caller", but "who may" — and never used to let anyone read: {@code
 * MessagingAccessMatrixTest} compares the two on every kind of conversation and of person.
 */
@ApplicationScoped
public class ConversationAudience {

  @Inject ConversationRepository conversationRepository;
  @Inject ConversationAudienceRepository audienceRepository;

  /**
   * Everyone who may open one ride's conversations, loaded once for the ride and all its groups.
   *
   * @param roles the live members of the team
   * @param registered per group, who is registered
   * @param leaders per group, its captain where the team has captains
   */
  record People(
      Map<Long, TeamRole> roles, Map<Long, Set<Long>> registered, Map<Long, Long> leaders) {

    /** Registered to this group or leading it; to any of them without a group. Members only. */
    Set<Long> involved(@Nullable Long groupId) {
      Set<Long> involved = new HashSet<>();
      if (groupId == null) {
        registered.values().forEach(involved::addAll);
        involved.addAll(leaders.values());
      } else {
        involved.addAll(registered.getOrDefault(groupId, Set.of()));
        Long leader = leaders.get(groupId);
        if (leader != null) {
          involved.add(leader);
        }
      }
      involved.retainAll(roles.keySet());
      return involved;
    }

    Set<Long> readersOfGroup(Long groupId) {
      Set<Long> readers = involved(groupId);
      roles.forEach((userId, role) -> {
        if (role.isOrganizer()) {
          readers.add(userId);
        }
      });
      return readers;
    }
  }

  /** The people of a ride: three queries, whatever its number of groups. */
  People ofRide(TeamEntity ride) {
    return new People(
        audienceRepository.findRoles(ride.getTeam().getId()),
        registeredByGroup(audienceRepository.findRideRegistrations(ride.getId())),
        ride.getTeam().isEnableGroupLeader()
            ? audienceRepository.findLeaders(ride.getId())
            : Map.of());
  }

  /** The ids of those who read this conversation now; empty when it is gone or closed to all. */
  @Transactional
  public Set<Long> readersOf(Long conversationId) {
    Conversation conversation = conversationRepository.findById(conversationId);
    return conversation == null ? Set.of() : readersOf(conversation);
  }

  Set<Long> readersOf(Conversation conversation) {
    if (!ConversationAccess.isMessagingOn(conversation)) {
      return Set.of();
    }
    Team team = conversation.getTeam();
    ConversationReadPolicy policy = conversation.getReadPolicy();
    Set<Long> listed =
        policy == ConversationReadPolicy.MEMBERS || policy == ConversationReadPolicy.DOMAIN
            ? audienceRepository.findJoined(conversation.getId())
            : Set.of();
    if (team == null) {
      return listed;
    }
    if (team.isDeleted()) {
      return Set.of();
    }
    TeamEntity entity = conversation.getTeamEntity();
    Map<Long, TeamRole> roles = new HashMap<>(audienceRepository.findRoles(team.getId()));
    if (entity != null) {
      roles.values().removeIf(role -> !ConversationAccess.isOpen(entity, role));
    }
    Set<Long> registered =
        policy == ConversationReadPolicy.REGISTERED && entity != null
            ? registered(entity, conversation.getRideGroupId())
            : Set.of();
    Set<Long> readers = new HashSet<>();
    roles.forEach((userId, role) -> {
      boolean reads =
          switch (policy) {
            case TEAM -> true;
            case ORGANIZERS -> role.isOrganizer();
            case ADMINS -> role.isAdmin();
            case REGISTERED -> role.isOrganizer() || registered.contains(userId);
            case MEMBERS, DOMAIN -> listed.contains(userId);
          };
      if (reads) {
        readers.add(userId);
      }
    });
    return readers;
  }

  private Set<Long> registered(TeamEntity context, @Nullable Long groupId) {
    TeamEntity entity = Hibernate.unproxy(context, TeamEntity.class);
    if (entity instanceof TripStage stage) {
      return audienceRepository.findTripRegistrations(stage.getTrip().getId());
    }
    Set<Long> registered = new HashSet<>(audienceRepository.findTripRegistrations(entity.getId()));
    if (groupId != null) {
      registered.addAll(ofRide(entity).involved(groupId));
    } else {
      audienceRepository
          .findRideRegistrations(entity.getId())
          .forEach(registration -> registered.add(registration.userId()));
    }
    return registered;
  }

  private static Map<Long, Set<Long>> registeredByGroup(List<Registration> registrations) {
    Map<Long, Set<Long>> byGroup = new HashMap<>();
    for (Registration registration : registrations) {
      byGroup
          .computeIfAbsent(registration.groupId(), id -> new HashSet<>())
          .add(registration.userId());
    }
    return byGroup;
  }
}
