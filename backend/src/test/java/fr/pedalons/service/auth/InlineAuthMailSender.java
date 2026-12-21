package fr.pedalons.service.auth;

import io.quarkus.test.Mock;
import jakarta.enterprise.context.ApplicationScoped;

/**
 * Sends before returning, so that tests read the mailbox right after the call and no mail lands in
 * the next test's. The real one is covered by {@link AuthMailSenderTest}.
 */
@Mock
@ApplicationScoped
public class InlineAuthMailSender extends AuthMailSender {

  @Override
  public void send(String description, Runnable mail) {
    run(description, mail);
  }
}
