package fr.pedalons.repository.ridetemplate;

import fr.pedalons.common.LikePatterns;
import fr.pedalons.domain.ridetemplate.RideTemplate;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.repository.common.BaseRepository;
import fr.pedalons.repository.query.PedalonsQuery;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class RideTemplateRepository implements BaseRepository<RideTemplate> {

  public Optional<RideTemplate> findByTeamAndSlug(Long teamId, String slug) {
    return find("team.id = ?1 AND slug = ?2", teamId, slug).firstResultOptional();
  }

  /**
   * The team's template, its row locked until the end of the transaction ({@code SELECT … FOR
   * UPDATE}): a programme of rides reads {@code nextNumber} once and writes it once, so two
   * programmes made at once from it wait for each other and number on (docs/LEDGER_*.md WEB-254).
   */
  public Optional<RideTemplate> findByTeamAndSlugForUpdate(Long teamId, String slug) {
    return find("team.id = ?1 AND slug = ?2", teamId, slug)
        .withLock(LockModeType.PESSIMISTIC_WRITE)
        .firstResultOptional();
  }

  /**
   * Locks the team's template row until the end of the transaction, loading nothing. Whoever writes
   * a template or raises its number takes it <b>before</b> locking routes: a programme holds the
   * template then locks its routes, and the other order would deadlock with it (docs/LEDGER_*.md
   * API-339). A template unknown or of another team locks nothing.
   */
  public void lock(Long teamId, Long templateId) {
    getEntityManager()
        .createNativeQuery(
            "select id from ride_templates where id = :id and team_id = :teamId for no key update")
        .setParameter("id", templateId)
        .setParameter("teamId", teamId)
        .getResultList();
  }

  public Optional<RideTemplate> findByTeamAndId(Long teamId, Long templateId) {
    return find("team.id = ?1 AND id = ?2", teamId, templateId).firstResultOptional();
  }

  public boolean existsByTeamAndSlug(Long teamId, String slug) {
    return count("team.id = ?1 AND slug = ?2", teamId, slug) > 0;
  }

  public PedalonsPage<RideTemplate> findByTeam(
      Long teamId, @Nullable String search, int page, int size) {
    PedalonsQuery pedalonsQuery =
        new PedalonsQuery()
            .and("team.id = :teamId", Map.of("teamId", teamId))
            .order("name asc, id asc");

    if (search != null && !search.isBlank()) {
      pedalonsQuery.and(
          LikePatterns.matches("name", ":search"), Map.of("search", LikePatterns.contains(search)));
    }

    return getPage(pedalonsQuery, page, size);
  }

  /**
   * Raises the template's next number by one, in one statement so that two rides created at once
   * from it take two numbers. A template of another team, gone, or numbering nothing is left alone.
   */
  public void raiseNextNumber(Long teamId, Long templateId) {
    update(
        "nextNumber = nextNumber + 1 where id = ?1 and team.id = ?2 and nextNumber is not null",
        templateId,
        teamId);
  }

  /** Ride templates a user created, for the GDPR data export. */
  public List<RideTemplate> findByCreator(Long domainId, Long userId) {
    return list("createdBy.id = ?2 and team.domain.id = ?1 order by createdAt", domainId, userId);
  }
}
