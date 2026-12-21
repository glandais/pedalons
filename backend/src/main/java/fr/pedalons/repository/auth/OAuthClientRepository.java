package fr.pedalons.repository.auth;

import fr.pedalons.common.LikePatterns;
import fr.pedalons.domain.auth.OAuthClient;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/** The applications members declared (docs/LEDGER_*.md API-201). */
@ApplicationScoped
public class OAuthClientRepository implements PanacheRepository<OAuthClient> {

  public Optional<OAuthClient> findByClientId(Long domainId, String clientId) {
    return find("domain.id = ?1 and clientId = ?2", domainId, clientId).firstResultOptional();
  }

  /**
   * {@link #findByClientId}, the row locked in share mode ({@code SELECT … FOR SHARE}) until the
   * transaction ends: the deletion of the client waits for every write that cites it, and a write
   * that waited finds it gone. Lock the client before any code or session.
   */
  public Optional<OAuthClient> findByClientIdForShare(Long domainId, String clientId) {
    return find("domain.id = ?1 and clientId = ?2", domainId, clientId)
        .withLock(LockModeType.PESSIMISTIC_READ)
        .firstResultOptional();
  }

  /** Newest first. */
  public List<OAuthClient> findByUser(Long userId) {
    return list("user.id = ?1 order by createdAt desc, id desc", userId);
  }

  public Optional<OAuthClient> findOwned(Long id, Long userId) {
    return find("id = ?1 and user.id = ?2", id, userId).firstResultOptional();
  }

  public long countByUser(Long userId) {
    return count("user.id", userId);
  }

  /** client_id to name for a page, one query; empty input runs none. */
  public Map<String, String> namesByClientId(Long domainId, Collection<String> clientIds) {
    if (clientIds.isEmpty()) {
      return Map.of();
    }
    Map<String, String> names = new HashMap<>();
    getEntityManager()
        .createQuery(
            "select c.clientId, c.name from OAuthClient c"
                + " where c.domain.id = :d and c.clientId in :ids",
            Object[].class)
        .setParameter("d", domainId)
        .setParameter("ids", clientIds)
        .getResultList()
        .forEach(row -> names.put((String) row[0], (String) row[1]));
    return names;
  }

  /** The platform admin's list: every domain, or one; newest first, ties broken by id. */
  public List<OAuthClient> search(
      @Nullable Long domainId, @Nullable String search, int page, int size) {
    Filter f = filter(domainId, search);
    return getEntityManager()
        .createQuery(
            "select c from OAuthClient c join fetch c.user u join fetch c.domain d"
                + f.where()
                + " order by c.createdAt desc, c.id desc",
            OAuthClient.class)
        .setParameter("d0", f.domainId())
        .setParameter("s0", f.like())
        .setParameter("s1", f.exact())
        .setFirstResult(page * size)
        .setMaxResults(size)
        .getResultList();
  }

  public long countSearch(@Nullable Long domainId, @Nullable String search) {
    Filter f = filter(domainId, search);
    return getEntityManager()
        .createQuery(
            "select count(c) from OAuthClient c join c.user u join c.domain d" + f.where(),
            Long.class)
        .setParameter("d0", f.domainId())
        .setParameter("s0", f.like())
        .setParameter("s1", f.exact())
        .getSingleResult();
  }

  private record Filter(String where, @Nullable Long domainId, String like, String exact) {}

  private static Filter filter(@Nullable Long domainId, @Nullable String search) {
    String s = search == null ? "" : search.trim();
    return new Filter(
        " where (:d0 is null or d.id = :d0)"
            + " and (:s1 = '' or c.clientId = :s1 or "
            + LikePatterns.matches("c.name", ":s0")
            + " or "
            + LikePatterns.matches("u.email", ":s0")
            + ")",
        domainId,
        LikePatterns.contains(s),
        s);
  }
}
