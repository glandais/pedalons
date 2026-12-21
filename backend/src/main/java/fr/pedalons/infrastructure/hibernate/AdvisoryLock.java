package fr.pedalons.infrastructure.hibernate;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

/**
 * A lock on a name rather than on a row, for the quotas that count then insert: there is no row to
 * lock yet, and two requests in flight together would each miss the other's uncommitted one.
 */
@ApplicationScoped
public class AdvisoryLock {

  @Inject EntityManager entityManager;

  /**
   * Takes the transaction-scoped advisory lock named {@code key}, waiting for whoever holds it; it
   * is released when the caller's transaction ends, whatever the outcome.
   */
  public void lockUntilEndOfTransaction(String key) {
    entityManager
        .createNativeQuery(
            "select 1 from pg_advisory_xact_lock(hashtextextended(:key, 0))", Integer.class)
        .setParameter("key", key)
        .getSingleResult();
  }
}
