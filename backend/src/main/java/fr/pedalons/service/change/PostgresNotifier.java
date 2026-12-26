package fr.pedalons.service.change;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.sql.PreparedStatement;
import org.hibernate.Session;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code select pg_notify(...)} on the current transaction's connection: Postgres delivers it to
 * every backend at the commit, and nothing on a rollback.
 */
@ApplicationScoped
public class PostgresNotifier {

  @Inject EntityManager entityManager;
  @Inject ObjectMapper objectMapper;

  void notify(ChangeNotification change) {
    notify(ChangeListener.CHANNEL, change);
  }

  public void notify(MessageSignal signal) {
    notify(ChangeListener.MESSAGES_CHANNEL, signal);
  }

  private void notify(String channel, Object payload) {
    String json = objectMapper.writeValueAsString(payload);
    entityManager
        .unwrap(Session.class)
        .doWork(connection -> {
          try (PreparedStatement st = connection.prepareStatement("select pg_notify(?, ?)")) {
            st.setString(1, channel);
            st.setString(2, json);
            st.execute();
          }
        });
  }
}
