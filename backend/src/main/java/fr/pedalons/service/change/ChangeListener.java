package fr.pedalons.service.change;

import io.quarkus.runtime.ShutdownEvent;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import org.eclipse.microprofile.config.Config;
import org.eclipse.microprofile.config.ConfigProvider;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import org.postgresql.PGConnection;
import org.postgresql.PGNotification;
import tools.jackson.databind.ObjectMapper;

/**
 * One dedicated {@code LISTEN pedalons_changes} connection per backend (docs/LEDGER_*.md API-243),
 * outside the pool (a pooled connection cannot hold a LISTEN: it goes back to the pool and is
 * reused), read by a daemon platform thread that hands every payload to the {@link ChangeHub}.
 *
 * <p>The connection is opened with the datasource's own url, user and password. When it drops, the
 * thread reconnects with a growing delay (1 s up to 30 s); after each <b>re</b>connection (not the
 * first connection) the hub tells every stream to {@code resync}, because notifications sent while
 * the connection was down are lost.
 *
 * <p>Switch: {@code pedalons.changes.enabled} (default true, also in the tests: the integration
 * tests exercise the real channel).
 */
@ApplicationScoped
public class ChangeListener {

  private static final Logger LOG = Logger.getLogger(ChangeListener.class);

  static final String CHANNEL = "pedalons_changes";

  /** Messages, apart from the content: see {@link MessageSignal}. */
  static final String MESSAGES_CHANNEL = "pedalons_messages";

  private static final int POLL_MILLIS = 1000;

  /** Quiet polls (1 s each) before the connection is probed. */
  private static final int PROBE_AFTER_IDLE_POLLS = 30;

  private static final long MIN_DELAY_MILLIS = 1000;
  private static final long MAX_DELAY_MILLIS = 30_000;

  @ConfigProperty(name = "pedalons.changes.enabled", defaultValue = "true")
  boolean enabled;

  @Inject ChangeHub hub;
  @Inject ObjectMapper objectMapper;

  private volatile boolean running;
  private volatile @Nullable Thread thread;
  private volatile @Nullable Connection connection;

  void onStart(@Observes StartupEvent event) {
    if (!enabled) {
      LOG.info("Change channel disabled (pedalons.changes.enabled=false)");
      return;
    }
    running = true;
    Thread t = new Thread(this::run, "change-listener");
    t.setDaemon(true);
    thread = t;
    t.start();
  }

  void onStop(@Observes ShutdownEvent event) {
    running = false;
    Thread t = thread;
    if (t != null) {
      t.interrupt();
    }
    closeConnection();
    if (t != null) {
      try {
        t.join(3000);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      }
    }
  }

  private void run() {
    long delay = MIN_DELAY_MILLIS;
    boolean first = true;
    while (running) {
      try (Connection conn = open()) {
        connection = conn;
        try (Statement st = conn.createStatement()) {
          st.execute("LISTEN " + CHANNEL);
          st.execute("LISTEN " + MESSAGES_CHANNEL);
        }
        if (!first) {
          LOG.info("Change channel reconnected; asking the clients to resync");
          hub.resync();
        }
        first = false;
        delay = MIN_DELAY_MILLIS;
        PGConnection pg = conn.unwrap(PGConnection.class);
        int idlePolls = 0;
        try (Statement probe = conn.createStatement()) {
          while (running) {
            PGNotification[] received = pg.getNotifications(POLL_MILLIS);
            if (received != null && received.length > 0) {
              idlePolls = 0;
              for (PGNotification n : received) {
                handle(n.getName(), n.getParameter());
              }
            } else if (++idlePolls >= PROBE_AFTER_IDLE_POLLS) {
              // getNotifications sends nothing: a connection cut silently (an idle TCP session
              // dropped by the Swarm VIP, a half-open socket) would look like a quiet channel for
              // ever. A round trip makes it fail, and the reconnect + resync path runs.
              idlePolls = 0;
              probe.execute("SELECT 1");
            }
          }
        }
      } catch (SQLException | RuntimeException e) {
        if (running) {
          LOG.warnf(e, "Change channel connection lost, retrying in %d ms", delay);
        }
      } finally {
        connection = null;
      }
      if (!running) {
        break;
      }
      try {
        Thread.sleep(delay);
      } catch (InterruptedException e) {
        if (!running) {
          break;
        }
      }
      delay = Math.min(delay * 2, MAX_DELAY_MILLIS);
    }
  }

  private void handle(String channel, String payload) {
    try {
      if (MESSAGES_CHANNEL.equals(channel)) {
        hub.dispatchMessage(objectMapper.readValue(payload, MessageSignal.class));
        return;
      }
      hub.dispatch(objectMapper.readValue(payload, ChangeNotification.class));
    } catch (RuntimeException e) {
      LOG.warnf(e, "Ignoring an unreadable change notification: %s", payload);
    }
  }

  private static Connection open() throws SQLException {
    Config config = ConfigProvider.getConfig();
    String url = config.getValue("quarkus.datasource.jdbc.url", String.class);
    String user = config.getOptionalValue("quarkus.datasource.username", String.class).orElse(null);
    String password =
        config.getOptionalValue("quarkus.datasource.password", String.class).orElse(null);
    java.util.Properties props = new java.util.Properties();
    if (user != null) {
      props.setProperty("user", user);
    }
    if (password != null) {
      props.setProperty("password", password);
    }
    props.setProperty("tcpKeepAlive", "true");
    // A probe that gets no answer fails after a minute instead of waiting for the OS retransmits.
    props.setProperty("socketTimeout", "60");
    return DriverManager.getConnection(url, props);
  }

  private void closeConnection() {
    Connection conn = connection;
    if (conn != null) {
      try {
        conn.close();
      } catch (SQLException e) {
        LOG.debug("Closing the change channel connection failed", e);
      }
    }
  }
}
