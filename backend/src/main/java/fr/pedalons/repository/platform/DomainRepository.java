package fr.pedalons.repository.platform;

import fr.pedalons.domain.platform.Domain;
import fr.pedalons.repository.common.BaseRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Optional;

@ApplicationScoped
public class DomainRepository implements BaseRepository<Domain> {

  public Optional<Domain> findByDomain(String domain) {
    return find("domain = ?1 and active = true and deleted = false", domain).firstResultOptional();
  }

  /** A site in service, as {@link #findByDomain}: a deactivated one resolves by no path. */
  public Optional<Domain> findActiveById(Long id) {
    return find("id = ?1 and active = true and deleted = false", id).firstResultOptional();
  }

  /** Whether a site holds this hostname, deactivated ones included: they may come back. */
  public boolean existsByDomain(String domain) {
    return count("domain = ?1 and deleted = false", domain) > 0;
  }
}
