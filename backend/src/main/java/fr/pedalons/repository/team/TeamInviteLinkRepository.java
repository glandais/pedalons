package fr.pedalons.repository.team;

import fr.pedalons.domain.team.TeamInviteLink;
import fr.pedalons.repository.common.BaseRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class TeamInviteLinkRepository implements BaseRepository<TeamInviteLink> {

  /** The link this token names on this site, if it can still be used. */
  public Optional<TeamInviteLink> findLiveByToken(Long domainId, String token) {
    return find(
            "from TeamInviteLink l join fetch l.team t where l.token = ?1 and l.expiresAt > ?2"
                + " and t.deleted = false and t.domain.id = ?3",
            token,
            Instant.now(),
            domainId)
        .firstResultOptional();
  }

  public Optional<TeamInviteLink> findLiveByTeam(Long teamId) {
    return find("team.id = ?1 and expiresAt > ?2", teamId, Instant.now()).firstResultOptional();
  }

  /**
   * Whether the link can still be used, asked of the database: an entity already loaded would still
   * look live after a revocation committed meanwhile.
   */
  public boolean isLive(Long id) {
    return count("id = ?1 and expiresAt > ?2 and team.deleted = false", id, Instant.now()) > 0;
  }

  /**
   * A bulk delete, in the database when it returns: Hibernate runs inserts before entity deletes,
   * which would break {@code uk_team_invite_links_team} when a link replaces another.
   */
  public void deleteByTeam(Long teamId) {
    delete("team.id = ?1", teamId);
  }

  public long deleteExpired() {
    return delete("expiresAt <= ?1", Instant.now());
  }

  /** The links a user created, for the GDPR data export. */
  public List<TeamInviteLink> findByCreator(Long domainId, Long userId) {
    return list(
        "from TeamInviteLink l join fetch l.team t where t.domain.id = ?1 and l.createdBy.id = ?2"
            + " order by l.createdAt",
        domainId,
        userId);
  }
}
