package fr.pedalons.repository.ride;

import fr.pedalons.domain.ride.RideGroupStory;
import fr.pedalons.repository.common.BaseRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;

/** The texts written after a ride (docs/LEDGER_*.md API-347). */
@ApplicationScoped
public class RideGroupStoryRepository implements BaseRepository<RideGroupStory> {

  /**
   * The texts of a ride's groups with their last writer, in one query. A text a deleted account
   * wrote first or last is left out until it is erased.
   */
  public List<RideGroupStory> findByRide(Long rideId) {
    return list(
        "from RideGroupStory s join fetch s.lastEditor"
            + " where s.rideGroup.ride.id = ?1"
            + " and s.lastEditor.deleted = false and s.createdBy.deleted = false",
        rideId);
  }

  public Optional<RideGroupStory> findByGroup(Long groupId) {
    return find("rideGroup.id", groupId).firstResultOptional();
  }

  /** The texts the user wrote first or last, for the GDPR data export. */
  public List<RideGroupStory> findForExport(Long domainId, Long userId) {
    return list(
        "from RideGroupStory s join fetch s.rideGroup g join fetch g.ride r join fetch r.team t"
            + " where t.domain.id = ?1 and (s.createdBy.id = ?2 or s.lastEditor.id = ?2)"
            + " order by s.createdAt",
        domainId,
        userId);
  }

  /** Account erasure: the texts the user wrote first or last. */
  public long deleteByAuthor(Long userId) {
    return delete("createdBy.id = ?1 or lastEditor.id = ?1", userId);
  }

  /** The texts of accounts deleted without this table being told (an older release). */
  public long deleteOfDeletedAuthors() {
    return delete(
        "createdBy.id in (select u.id from User u where u.deleted = true)"
            + " or lastEditor.id in (select u.id from User u where u.deleted = true)");
  }
}
