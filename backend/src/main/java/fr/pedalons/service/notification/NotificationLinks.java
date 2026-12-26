package fr.pedalons.service.notification;

import fr.pedalons.enums.NotificationSubjectType;
import org.jspecify.annotations.Nullable;

/**
 * Web paths for links sent outside the app.
 *
 * <p>The canonical English form of each route in {@code contracts/routes.yaml}: both routers
 * register every locale variant, so one form opens in whatever language the reader uses — the same
 * choice {@code AdContactEmailService} made. A route renamed there must be renamed here.
 */
final class NotificationLinks {

  /**
   * The profile's notification settings, a page of their own: {@code profileNotifications} in
   * routes.yaml (a deeplink, so the app opens it when installed).
   */
  static final String PREFERENCES_PATH = "/profile/notifications";

  private NotificationLinks() {}

  /**
   * An invitation opens the team list, not the team: that is where pending invitations are shown
   * and accepted, and the team page itself may not be readable before joining.
   */
  static final String TEAMS_PATH = "/teams";

  static String subjectPath(NotificationSubjectType type, String teamSlug, String slug) {
    if (type == NotificationSubjectType.REPORT) {
      // The team's moderation queue: {@code teamAdminReports} in routes.yaml. A platform admin
      // reaches it too.
      return "/teams/" + teamSlug + "/admin/reports";
    }
    String segment =
        switch (type) {
          case RIDE -> "rides";
          case TRIP -> "trips";
          case POST -> "posts";
          case ROUTE -> "routes";
          case TEAM, REPORT -> null;
        };
    return segment == null ? TEAMS_PATH : "/teams/" + teamSlug + "/" + segment + "/" + slug;
  }

  /** A team's page: {@code team} in routes.yaml. */
  static String teamPath(String teamSlug) {
    return "/teams/" + teamSlug;
  }

  /** Where requests to join are answered: {@code teamAdminMembers} in routes.yaml. */
  static String joinRequestsPath(String teamSlug) {
    return "/teams/" + teamSlug + "/admin/members";
  }

  /** The team's agenda: {@code teamAgenda} in routes.yaml. */
  static String agendaPath(String teamSlug) {
    return "/teams/" + teamSlug + "/agenda";
  }

  /**
   * What a notification opens, in every channel: the stage its comment is on when there is one, else
   * the subject (docs/LEDGER_*.md MOB-273).
   */
  static String notificationPath(
      NotificationSubjectType type, String teamSlug, String slug, @Nullable String stageSlug) {
    return type == NotificationSubjectType.TRIP && stageSlug != null
        ? stagePath(teamSlug, slug, stageSlug)
        : subjectPath(type, teamSlug, slug);
  }

  /**
   * A stage's own page: {@code stage} in routes.yaml. Its view carries the stage's comment thread
   * (NOTIF-23).
   */
  static String stagePath(String teamSlug, String tripSlug, String stageSlug) {
    return "/teams/" + teamSlug + "/trips/" + tripSlug + "/stages/" + stageSlug;
  }
}
