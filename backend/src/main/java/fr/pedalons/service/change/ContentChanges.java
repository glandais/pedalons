package fr.pedalons.service.change;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.gpx.GpxPreview;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Status;
import jakarta.transaction.TransactionSynchronizationRegistry;
import java.sql.PreparedStatement;
import org.hibernate.Session;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.ObjectMapper;

/**
 * The single place where a write announces itself (docs/LEDGER_*.md API-242): services call {@link
 * #emit} instead of each calling the consequences by hand (weather replanning, thumbnails…).
 *
 * <p>The event is fired <b>synchronously</b> and the observers are plain {@code @Observes}, not
 * {@code TransactionPhase.AFTER_SUCCESS}: they run <b>inside the emitter's transaction</b>.
 * {@code WeatherDemandWake} already registers its own work for after the commit (a synchronization,
 * nothing on a rollback) and refuses to act outside an ACTIVE transaction; and resetting the
 * thumbnails is a write that must belong to the emitter's transaction, so it commits or rolls back
 * with the change itself. An observer must therefore stay cheap and never draw or call out.
 *
 * <p>After the observers, a {@code pg_notify('pedalons_changes', json)} is issued in the same
 * transaction (docs/LEDGER_*.md API-243): Postgres delivers it only at commit, to every backend
 * listening, and nothing on a rollback. The payload is built by loading the object by id; an
 * object that cannot be found notifies nothing. Without any transaction (a caller outside
 * one), the notification gets a short transaction of its own; in a transaction already marked
 * rollback-only, nothing is notified.
 */
@ApplicationScoped
public class ContentChanges {

  private static final Logger LOG = Logger.getLogger(ContentChanges.class);

  @Inject Event<ContentChange> event;
  @Inject EntityManager entityManager;
  @Inject TransactionSynchronizationRegistry txRegistry;
  @Inject ObjectMapper objectMapper;

  public void emit(ContentChange change) {
    event.fire(change);
    notifyClients(change);
  }

  private void notifyClients(ContentChange change) {
    switch (txRegistry.getTransactionStatus()) {
      case Status.STATUS_ACTIVE -> notifyIfFound(change);
      // The object is loaded inside the short transaction too (lazy team and domain).
      case Status.STATUS_NO_TRANSACTION ->
          QuarkusTransaction.requiringNew().run(() -> notifyIfFound(change));
      // Marked rollback-only or rolling back: the write will not happen, so nothing is announced
      // (a notification in a transaction of its own would commit for a change that never was).
      default ->
          LOG.debugf(
              "Nothing to notify for %s %s: the transaction cannot commit",
              change.type(), change.id());
    }
  }

  private void notifyIfFound(ContentChange change) {
    ChangeNotification notification = describe(change);
    if (notification == null) {
      LOG.debugf("Nothing to notify for %s %s: not found", change.type(), change.id());
      return;
    }
    notify(objectMapper.writeValueAsString(notification));
  }

  /** {@code select pg_notify(...)} through the JDBC connection of the current transaction. */
  private void notify(String json) {
    entityManager
        .unwrap(Session.class)
        .doWork(connection -> {
          try (PreparedStatement st = connection.prepareStatement("select pg_notify(?, ?)")) {
            st.setString(1, ChangeListener.CHANNEL);
            st.setString(2, json);
            st.execute();
          }
        });
  }

  private @Nullable ChangeNotification describe(ContentChange change) {
    return switch (change.type()) {
      case RIDE -> ofTeamEntity(entityManager.find(Ride.class, change.id()), change);
      case TRIP -> ofTeamEntity(entityManager.find(Trip.class, change.id()), change);
      case ROUTE -> ofTeamEntity(entityManager.find(Route.class, change.id()), change);
      case PREVIEW -> {
        GpxPreview preview = entityManager.find(GpxPreview.class, change.id());
        yield preview == null
            ? null
            : new ChangeNotification(
                preview.getDomain().getId(),
                ChangeType.PREVIEW,
                preview.getPublicId().toString(),
                null,
                null,
                null,
                null,
                preview.getCreatedBy().getId(),
                change.natures());
      }
    };
  }

  private @Nullable ChangeNotification ofTeamEntity(@Nullable TeamEntity entity, ContentChange c) {
    if (entity == null) {
      return null;
    }
    Team team = entity.getTeam();
    return new ChangeNotification(
        team.getDomain().getId(),
        c.type(),
        TsidUtils.toString(entity.getId()),
        team.getId(),
        team.getSlug(),
        entity.getSlug(),
        entity.getStatus().name(),
        null,
        c.natures(),
        c.previousSlug());
  }

  public void emit(ChangeType type, long id, ChangeNature first, ChangeNature... more) {
    emit(ContentChange.of(type, id, first, more));
  }
}
