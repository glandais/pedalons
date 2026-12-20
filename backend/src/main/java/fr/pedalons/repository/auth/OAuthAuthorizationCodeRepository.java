package fr.pedalons.repository.auth;

import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import java.util.Optional;

@ApplicationScoped
public class OAuthAuthorizationCodeRepository implements PanacheRepository<OAuthAuthorizationCode> {

  /**
   * The code, its row locked ({@code SELECT … FOR UPDATE}) until the transaction ends: of two
   * exchanges of the same code, the second waits, then finds the row deleted.
   */
  public Optional<OAuthAuthorizationCode> findByCodeHashForUpdate(String codeHash) {
    return find("codeHash", codeHash)
        .withLock(LockModeType.PESSIMISTIC_WRITE)
        .firstResultOptional();
  }

  public long deleteExpiredCodes() {
    return delete("expiresAt < instant");
  }

  /** The pending codes of a member for an internal client (docs/LEDGER_*.md API-269). */
  public long deleteByUserAndClientId(Long userId, String clientId) {
    return delete("user.id = ?1 and clientId = ?2", userId, clientId);
  }

  /** The pending codes of a deleted application (docs/LEDGER_*.md API-201). */
  public long deleteByClientId(String clientId) {
    return delete("clientId", clientId);
  }

  /**
   * Codes whose client_id is no application of their domain. A client_id holding {@code :} is never
   * swept: it is the form reserved to the internal clients of the central sign-in (docs/LEDGER_*.md
   * API-269), which are not in the table; their expired codes leave through {@link
   * #deleteExpiredCodes}.
   */
  public long deleteOrphans() {
    return getEntityManager()
        .createNativeQuery(
            "delete from oauth_authorization_codes c where position(':' in c.client_id) = 0"
                + " and not exists (select 1 from oauth_clients k where k.client_id = c.client_id"
                + " and k.domain_id = c.domain_id)")
        .executeUpdate();
  }

  /** The pending codes of a client of one domain, for an application in no table (docs/LEDGER_*.md API-307). */
  public long deleteByClientIdInDomain(Long domainId, String clientId) {
    return delete("domainId = ?1 and clientId = ?2", domainId, clientId);
  }
}
