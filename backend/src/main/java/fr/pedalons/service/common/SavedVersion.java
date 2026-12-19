package fr.pedalons.service.common;

import fr.pedalons.domain.common.TeamEntity;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * The version a ride or a trip carries after a save, which a sheet saved as it goes sends back as
 * {@code expectedVersion} (docs/LEDGER_*.md WEB-253, API-300).
 */
public final class SavedVersion {

  private SavedVersion() {}

  /**
   * Every save of the entity moves its version, even when only a child changed (the groups of a
   * ride, the stages of a trip hang off it without touching its row): flushes, then forces the
   * increment if the flush did not make it, so the version the response carries is already the new
   * one. A concurrent save of the same entity fails here as an {@code OptimisticLockException},
   * answered 409.
   *
   * <p>{@code updatedAt} moves with the version (docs/LEDGER_*.md API-23): touching it before the
   * flush makes the row dirty, so the flush writes {@code updated_at} and raises the version through
   * the ordinary optimistic path. The forced increment alone would write the version column only, and
   * an entity whose children alone changed would escape {@code ?updatedSince=}. The lock stays as a
   * safety net.
   */
  public static void raise(EntityManager em, TeamEntity entity, @Nullable Long versionBeforeSave) {
    entity.setUpdatedAt(Instant.now());
    em.flush();
    if (Objects.equals(entity.getVersion(), versionBeforeSave)) {
      em.lock(entity, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }
  }
}
