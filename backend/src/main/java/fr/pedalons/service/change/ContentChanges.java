package fr.pedalons.service.change;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;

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
 * <p>The second lot (docs/LEDGER_*.md API-243) will add a {@code pg_notify} here, for the clients.
 */
@ApplicationScoped
public class ContentChanges {

  @Inject Event<ContentChange> event;

  public void emit(ContentChange change) {
    event.fire(change);
  }

  public void emit(ChangeType type, long id, ChangeNature first, ChangeNature... more) {
    emit(ContentChange.of(type, id, first, more));
  }
}
