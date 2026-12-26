package fr.pedalons.service.notification;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.infrastructure.push.FcmClient;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The {@link NotificationChannel#PUSH} channel: one FCM message per registered device of the
 * recipient.
 *
 * <p>Off unless a service account is configured — see {@link FcmClient#isConfigured()}. Until then
 * the channel is unavailable, so the fan-out queues no push delivery and the preferences screen
 * offers no switch that would do nothing.
 */
@ApplicationScoped
public class PushNotificationSender implements NotificationChannelSender {

  @Inject FcmClient fcm;
  @Inject DevicePush devicePush;
  @Inject NotificationTexts texts;

  @Override
  public NotificationChannel channel() {
    return NotificationChannel.PUSH;
  }

  @Override
  public boolean isEnabled() {
    return fcm.isConfigured();
  }

  @Override
  public void send(NotificationMessage message) throws Exception {
    NotificationTexts.Rendered rendered = texts.render(message);
    devicePush.send(
        message.recipientUserId(),
        rendered.title(),
        rendered.body(),
        data(message),
        message.expiresAt());
  }

  /**
   * What the app reads when the member taps the notification: the type it words itself, the inbox
   * row to mark read, and the in-app path to open — the same path the e-mail links to, so a route
   * renamed in {@code contracts/routes.yaml} moves both at once.
   */
  private static Map<String, String> data(NotificationMessage message) {
    Map<String, String> data = new LinkedHashMap<>();
    data.put("type", message.type().name());
    data.put("notificationId", TsidUtils.toString(message.notificationId()));
    data.put("teamSlug", message.teamSlug());
    data.put("subjectType", message.subjectType().name());
    data.put("subjectSlug", message.subjectSlug());
    data.put("path", message.path());
    return data;
  }
}
