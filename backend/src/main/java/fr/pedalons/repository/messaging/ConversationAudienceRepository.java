package fr.pedalons.repository.messaging;

import fr.pedalons.enums.ConversationMembership;
import fr.pedalons.enums.TeamRole;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The ids {@code ConversationAudience} works out the readers of a conversation from. */
@ApplicationScoped
public class ConversationAudienceRepository {

  @Inject EntityManager em;

  /** Someone registered to a group of a ride. */
  public record Registration(Long groupId, Long userId) {}

  /** The live members of a team, with their role. */
  public Map<Long, TeamRole> findRoles(Long teamId) {
    Map<Long, TeamRole> roles = new HashMap<>();
    em.createQuery(
            "select ut.user.id, ut.role from UserTeam ut"
                + " where ut.team.id = :teamId and ut.user.deleted = false",
            Object[].class)
        .setParameter("teamId", teamId)
        .getResultList()
        .forEach(row -> roles.put((Long) row[0], (TeamRole) row[1]));
    return roles;
  }

  public List<Registration> findRideRegistrations(Long rideId) {
    return em.createQuery(
            "select new"
                + " fr.pedalons.repository.messaging.ConversationAudienceRepository$Registration(p.rideGroup.id,"
                + " p.user.id) from RideParticipation p where p.rideGroup.ride.id = :rideId",
            Registration.class)
        .setParameter("rideId", rideId)
        .getResultList();
  }

  /** The captain of each group of a ride that has one, by group. */
  public Map<Long, Long> findLeaders(Long rideId) {
    Map<Long, Long> leaders = new HashMap<>();
    em.createQuery(
            "select g.id, g.leader.id from RideGroup g"
                + " where g.ride.id = :rideId and g.leader is not null",
            Object[].class)
        .setParameter("rideId", rideId)
        .getResultList()
        .forEach(row -> leaders.put((Long) row[0], (Long) row[1]));
    return leaders;
  }

  public Set<Long> findTripRegistrations(Long tripId) {
    return new HashSet<>(
        em.createQuery(
                "select p.user.id from TripParticipation p where p.trip.id = :tripId", Long.class)
            .setParameter("tripId", tripId)
            .getResultList());
  }

  /** Who joined a conversation on invitation, or a channel of the site. */
  public Set<Long> findJoined(Long conversationId) {
    return new HashSet<>(
        em.createQuery(
                "select m.user.id from ConversationMember m where m.conversation.id = :id"
                    + " and m.membership in :joined and m.user.deleted = false",
                Long.class)
            .setParameter("id", conversationId)
            .setParameter(
                "joined", List.of(ConversationMembership.MEMBER, ConversationMembership.MANAGER))
            .getResultList());
  }
}
