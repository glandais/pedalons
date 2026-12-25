package fr.pedalons.repository.platform;

import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.repository.common.BaseRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class DomainAliasRepository implements BaseRepository<DomainAlias> {

  /** An alias in service: active itself, and its parent site too (docs/LEDGER_*.md SEC-50). */
  public Optional<DomainAlias> findByHostname(String hostname) {
    return find(
            "hostname = ?1 and active = true and deleted = false"
                + " and domain.active = true and domain.deleted = false",
            hostname)
        .firstResultOptional();
  }

  /** As {@link #findByHostname}, by id (docs/LEDGER_*.md API-269). */
  public Optional<DomainAlias> findActiveById(Long id) {
    return find(
            "id = ?1 and active = true and deleted = false"
                + " and domain.active = true and domain.deleted = false",
            id)
        .firstResultOptional();
  }

  public Optional<DomainAlias> findByIdOptional(Long id) {
    return find("id = ?1 and deleted = false", id).firstResultOptional();
  }

  public boolean existsByHostname(String hostname) {
    return count("hostname = ?1 and deleted = false", hostname) > 0;
  }

  /**
   * The deleted alias still holding this name, whatever its parent site: the column is unique over
   * the whole table, deleted rows included (docs/LEDGER_*.md API-326).
   */
  public Optional<DomainAlias> findDeletedByHostname(String hostname) {
    return find("hostname = ?1 and deleted = true", hostname).firstResultOptional();
  }

  public List<DomainAlias> listByDomain(Long domainId) {
    return list(
        "select da from DomainAlias da"
            + " left join fetch da.pinnedTeam"
            + " left join fetch da.domain"
            + " where da.domain.id = ?1 and da.deleted = false"
            + " order by da.hostname",
        domainId);
  }

  /** The active alias pinned on a team, if any — the site that team's members know. */
  public Optional<DomainAlias> findActiveByPinnedTeam(Long teamId) {
    return find(
            "pinnedTeam.id = ?1 and active = true and deleted = false order by createdAt", teamId)
        .firstResultOptional();
  }
}
