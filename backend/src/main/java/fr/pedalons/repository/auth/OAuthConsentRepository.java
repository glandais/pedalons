package fr.pedalons.repository.auth;

import fr.pedalons.domain.auth.OAuthConsent;
import fr.pedalons.enums.OAuthScope;
import io.hypersistence.tsid.TSID;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** The consents members gave the applications they authorized (docs/LEDGER_*.md API-270). */
@ApplicationScoped
public class OAuthConsentRepository implements PanacheRepository<OAuthConsent> {

  public Optional<OAuthConsent> find(Long userId, Long clientId) {
    return find("user.id = ?1 and client.id = ?2", userId, clientId).firstResultOptional();
  }

  /**
   * Adds {@code scopes} to what the member accepted from the application, in one statement so that
   * two tabs authorizing at once leave the union of both: the row is created, or its set widened.
   * {@code updated_at} moves only when the set grows; {@code last_used_at} always does.
   */
  public void recordUnion(Long userId, Long clientId, Set<OAuthScope> scopes, boolean silent) {
    // silent: the screen promised to remember (an https address that is not this machine); the
    // scopes then also join the ones a code may leave for without a screen.
    getEntityManager()
        .createNativeQuery(
            "insert into oauth_consents (id, user_id, oauth_client_id, scopes, silent_scopes,"
                + " created_at, updated_at, last_used_at) values (:id, :user, :client,"
                + " string_to_array(:scopes, ' '), string_to_array(:silent, ' '), now(), now(),"
                + " now()) on conflict (user_id, oauth_client_id) do update set"
                + " scopes = (select array_agg(distinct s order by s) from"
                + " unnest(oauth_consents.scopes || excluded.scopes) s), silent_scopes ="
                + " coalesce((select array_agg(distinct s order by s) from"
                + " unnest(oauth_consents.silent_scopes || excluded.silent_scopes) s),"
                + " '{}'), updated_at = case when excluded.scopes <@ oauth_consents.scopes"
                + " and excluded.silent_scopes <@ oauth_consents.silent_scopes then"
                + " oauth_consents.updated_at else now() end, last_used_at = now()")
        .setParameter("id", TSID.Factory.getTsid().toLong())
        .setParameter("user", userId)
        .setParameter("client", clientId)
        .setParameter("scopes", OAuthScope.format(scopes))
        .setParameter("silent", silent ? OAuthScope.format(scopes) : "")
        .executeUpdate();
  }

  /** A use of the consent: the code issued under it. */
  public int touch(Long consentId) {
    return update("lastUsedAt = instant where id = ?1", consentId);
  }

  /** The member's consent to an application, by its public {@code client_id}. */
  public long deleteByUserAndClientId(Long userId, String clientId) {
    return getEntityManager()
        .createNativeQuery(
            "delete from oauth_consents c using oauth_clients k"
                + " where k.id = c.oauth_client_id and c.user_id = :user and k.client_id = :client")
        .setParameter("user", userId)
        .setParameter("client", clientId)
        .executeUpdate();
  }

  /** Every consent given to an application: its name or its return addresses changed. */
  public long deleteByClient(Long clientId) {
    return delete("client.id", clientId);
  }

  /** Every consent of a member: a sign-out everywhere, a password reset. */
  public long deleteByUser(Long userId) {
    return delete("user.id", userId);
  }

  /**
   * Consents unused since {@code before} that no live session of the application keeps open for the
   * person: a forgotten consent does not reopen an access years later. One idempotent statement.
   */
  public int deleteStale(Instant before) {
    return getEntityManager()
        .createNativeQuery(
            "delete from oauth_consents c where c.last_used_at < :before and not exists ( select 1"
                + " from auth_sessions s join oauth_clients cl on cl.id = c.oauth_client_id where"
                + " s.user_id = c.user_id and s.device_client = 'oauth:' || cl.client_id and"
                + " s.revoked = false and s.expires_at > now())")
        .setParameter("before", before)
        .executeUpdate();
  }

  /** The member's consents with their application, newest use first: one query. */
  public List<OAuthConsent> findByUserWithClient(Long userId) {
    return getEntityManager()
        .createQuery(
            "select c from OAuthConsent c join fetch c.client where c.user.id = :userId"
                + " order by c.lastUsedAt desc, c.id desc",
            OAuthConsent.class)
        .setParameter("userId", userId)
        .getResultList();
  }
}
