package fr.pedalons.repository.feedback;

import fr.pedalons.domain.feedback.ErrorOccurrence;
import fr.pedalons.enums.ClientPlatform;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class ErrorOccurrenceRepository implements PanacheRepository<ErrorOccurrence> {

  /** What {@code FeedbackGithubWorker} sums up in the daily comment of an issue. */
  public record Summary(
      long occurrences, long users, long visitorOccurrences, List<String> versions) {}

  /** Error reports this member's clients sent since {@code since} — the rate limit. */
  public long countByUserSince(Long userId, Instant since) {
    return count("user.id = ?1 and createdAt >= ?2", userId, since);
  }

  /** Error reports sent without a session on this site since {@code since} — the site's cap. */
  public long countVisitorsSince(Long domainId, Instant since) {
    return count("user.id is null and domain.id = ?1 and createdAt >= ?2", domainId, since);
  }

  /**
   * The occurrence a signature's issue shows: the most recent of a member's, whose context is
   * complete, else the most recent of a visitor's.
   */
  public Optional<ErrorOccurrence> findLatest(Long signatureId) {
    return find(
            "signature.id = ?1 order by case when user.id is null then 1 else 0 end, createdAt"
                + " desc, id desc",
            signatureId)
        .firstResultOptional();
  }

  /** Occurrences of a signature after {@code since}: four aggregate queries, whatever the count. */
  public Summary summarizeSince(Long signatureId, Instant since) {
    long occurrences = count("signature.id = ?1 and createdAt > ?2", signatureId, since);
    long users =
        getEntityManager()
            .createQuery(
                "select count(distinct o.user.id) from ErrorOccurrence o"
                    + " where o.signature.id = :id and o.createdAt > :since",
                Long.class)
            .setParameter("id", signatureId)
            .setParameter("since", since)
            .getSingleResult();
    long visitorOccurrences =
        count("signature.id = ?1 and user.id is null and createdAt > ?2", signatureId, since);
    List<String> versions =
        getEntityManager()
            .createQuery(
                "select distinct o.appVersion from ErrorOccurrence o"
                    + " where o.signature.id = :id and o.createdAt > :since"
                    + " order by o.appVersion",
                String.class)
            .setParameter("id", signatureId)
            .setParameter("since", since)
            .getResultList();
    return new Summary(occurrences, users, visitorOccurrences, versions);
  }

  /**
   * Distinct versions a signature was reported on, after {@code after} (exclusive) or at/before.
   * Not those an app sent without a session: anyone can make them up, they never count
   * (docs/LEDGER_*.md ISSUE-11, {@code FeedbackService#trustedVersion}).
   */
  public List<String> findVersions(Long signatureId, Instant instant, boolean after) {
    return getEntityManager()
        .createQuery(
            "select distinct o.appVersion from ErrorOccurrence o where o.signature.id = :id and"
                + " (o.user is not null or o.signature.platform = :web) and"
                + (after ? " o.createdAt > :instant" : " o.createdAt <= :instant"),
            String.class)
        .setParameter("id", signatureId)
        .setParameter("web", ClientPlatform.WEB)
        .setParameter("instant", instant)
        .getResultList();
  }

  public long deleteCreatedBefore(Instant before) {
    return delete("createdAt < ?1", before);
  }
}
