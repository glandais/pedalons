package fr.pedalons.service.notification;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.TeamWebhookKind;
import fr.pedalons.infrastructure.webhook.WebhookHttpClient;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The pure parts of phase 5: digest time, webhook format and address checks, texts. */
class NotificationPhase5UnitTest {

  private final NotificationTexts texts = new NotificationTexts();

  @Test
  void nextDigest_isTheNextSevenOClock_inTheRecipientsZone() {
    // 05:00 UTC = 07:00 in Paris (summer): exactly on time is not "after", so tomorrow.
    assertEquals(
        Instant.parse("2026-09-22T05:00:00Z"),
        NotificationDispatchService.nextDigest(Instant.parse("2026-09-21T05:00:00Z"), null));
    assertEquals(
        Instant.parse("2026-09-21T05:00:00Z"),
        NotificationDispatchService.nextDigest(
            Instant.parse("2026-09-20T22:00:00Z"), "Europe/Paris"));
    assertEquals(
        Instant.parse("2026-09-21T11:00:00Z"),
        NotificationDispatchService.nextDigest(
            Instant.parse("2026-09-21T06:00:00Z"), "America/New_York"));
  }

  @Test
  void webhookKind_isReadFromTheUrl() {
    assertEquals(
        TeamWebhookKind.SLACK,
        TeamWebhookKind.of(URI.create("https://hooks.slack.com/services/a")));
    assertEquals(
        TeamWebhookKind.DISCORD,
        TeamWebhookKind.of(URI.create("https://discord.com/api/webhooks/1/abc")));
    assertEquals(
        TeamWebhookKind.GENERIC, TeamWebhookKind.of(URI.create("https://discord.com/channels/1")));
    assertEquals(TeamWebhookKind.GENERIC, TeamWebhookKind.of(URI.create("https://example.org/h")));
    assertEquals(
        TeamWebhookKind.MATTERMOST,
        TeamWebhookKind.of(URI.create("https://chat.club.fr/hooks/xjh4mk3ow7fg5edtcz8bdcfr1e")));
    assertEquals(
        TeamWebhookKind.GENERIC,
        TeamWebhookKind.of(URI.create("https://example.org/hooks/not-a-mattermost-id")));
  }

  @Test
  void mattermostText_cannotPingTheChannel_norBreakTheMarkdown() {
    String escaped = TeamWebhookMessages.mattermostEscape("Sortie *rapide* @channel <b>");
    assertFalse(escaped.contains("@channel"), escaped);
    assertTrue(escaped.contains("@\u200Bchannel"), escaped);
    assertTrue(escaped.contains("\\*rapide\\*"), escaped);
    assertTrue(escaped.contains("&lt;b&gt;"), escaped);
  }

  @Test
  void webhookUrl_mustBeHttpsToAPublicHost() {
    assertTrue(WebhookHttpClient.isAcceptable(URI.create("https://example.org/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("http://example.org/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("https://localhost/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("https://127.0.0.1/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("https://192.168.1.10/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("https://100.64.0.1/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("https://[::1]/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("https://[fd00::1]/hook")));
    assertFalse(WebhookHttpClient.isAcceptable(URI.create("https://user:pw@example.org/hook")));
  }

  @Test
  void slackControlCharacters_areEscaped() {
    assertEquals("a &lt;b&gt; &amp; c", TeamWebhookMessages.slackEscape("a <b> & c"));
  }

  @Test
  void rideUpdated_saysWhatChanged() {
    NotificationTexts.Rendered rendered =
        texts.render(
            NotificationType.RIDE_UPDATED,
            "fr",
            NotificationTexts.Zones.forReader("Europe/Paris", "Europe/Paris"),
            "Alice",
            "Le Club",
            "Col du Galibier",
            Instant.parse("2026-09-20T06:30:00Z"),
            null,
            "Pédalons",
            List.of(NotificationChange.DATE_TIME, NotificationChange.START_PLACE));
    assertTrue(rendered.body().contains("08:30"), rendered.body());
    assertTrue(rendered.body().contains("point de départ"), rendered.body());
  }

  @Test
  void frameTexts_areCompleteInEveryLanguage() {
    for (String language : NotificationTexts.languages()) {
      assertTrue(NotificationTexts.isFrameComplete(texts.bundle(language)), language);
    }
  }

  @Test
  void teamSubject_opensTheTeamList() {
    assertEquals(
        "/teams", NotificationLinks.subjectPath(NotificationSubjectType.TEAM, "club", "club"));
  }

  // ------------------------------------------------------------ team webhook texts (NOTIF-21, 22)

  private static final URI MATTERMOST =
      URI.create("https://chat.club.fr/hooks/xjh4mk3ow7fg5edtcz8bdcfr1e");
  private static final URI SLACK = URI.create("https://hooks.slack.com/services/a");

  private TeamWebhookMessages messages() {
    TeamWebhookMessages messages = new TeamWebhookMessages();
    messages.texts =
        new NotificationTexts(
            java.time.Clock.fixed(Instant.parse("2026-12-16T10:00:00Z"), java.time.ZoneOffset.UTC));
    messages.objectMapper = tools.jackson.databind.json.JsonMapper.builder().build();
    return messages;
  }

  private static fr.pedalons.domain.notification.NotificationEventEntry event(
      NotificationType type, NotificationSubjectType subjectType, String when) {
    var e = new fr.pedalons.domain.notification.NotificationEventEntry();
    e.setId(1L);
    e.setType(type);
    e.setCreatedAt(Instant.parse("2026-12-16T09:00:00Z"));
    e.setTeamName("N-Peloton");
    e.setTeamSlug("n-peloton");
    e.setSubjectType(subjectType);
    e.setSubjectSlug("sortie-1");
    e.setSubjectName("Boucle");
    e.setSubjectDateTime(Instant.parse(when));
    e.setSubjectTimezone("Europe/Paris");
    e.setBaseUrl("https://www.pedalons.fr");
    e.setSiteName("Pédalons");
    return e;
  }

  private String text(String json) {
    return tools.jackson.databind.json.JsonMapper.builder()
        .build()
        .readTree(json)
        .get("text")
        .asString();
  }

  @Test
  void webhook_cancellation_neverSaysYou() {
    var e =
        event(
            NotificationType.RIDE_CANCELLED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    for (URI url : List.of(MATTERMOST, SLACK)) {
      String text = text(messages().forEvent(e, url, "fr", null));
      assertTrue(text.contains("La sortie du dim. 20 déc. · 08:00 est annulée."), text);
      assertFalse(text.contains("vous"), text);
    }
    String en = text(messages().forEvent(e, SLACK, "en", null));
    assertTrue(en.contains("The ride on Sun, Dec 20 · 8:00 AM is cancelled."), en);
    assertFalse(en.contains("you"), en);
  }

  @Test
  void webhook_update_neverSaysYou_withDateAndPlace() {
    var e =
        event(NotificationType.RIDE_UPDATED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    e.setChangeList(List.of(NotificationChange.DATE_TIME, NotificationChange.START_PLACE));
    for (URI url : List.of(MATTERMOST, SLACK)) {
      String text = text(messages().forEvent(e, url, "fr", null));
      assertTrue(text.contains("Cette sortie a changé : "), text);
      assertFalse(text.contains("vous"), text);
      assertFalse(text.contains("participez"), text);
    }
  }

  @Test
  void webhook_newRide_listsGroups_emojiAndAsterisk() {
    var e =
        event(
            NotificationType.RIDE_PUBLISHED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    e.setGroupNameList(List.of("G1🌶️", "Gravel *Chill*, long", "G3"));
    String mm = text(messages().forEvent(e, MATTERMOST, "fr", null));
    assertTrue(
        mm.contains("Nouvelle sortie publiée.\nGroupes : G1🌶️, Gravel \\*Chill\\*, long, G3"), mm);
    assertFalse(mm.contains("publiée par"), mm);
    String slack = text(messages().forEvent(e, SLACK, "fr", null));
    assertTrue(slack.contains("Groupes : G1🌶️, Gravel *Chill*, long, G3"), slack);
    String discord =
        messages().forEvent(e, URI.create("https://discord.com/api/webhooks/1/abc"), "en", null);
    assertTrue(discord.contains("Groups: G1"), discord);
  }

  @Test
  void webhook_newRide_withOneGroup_hasNoGroupsLine() {
    var e =
        event(
            NotificationType.RIDE_PUBLISHED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    e.setGroupNameList(List.of("Seul"));
    assertFalse(text(messages().forEvent(e, MATTERMOST, "fr", null)).contains("Groupes"));
  }

  @Test
  void webhook_oldEvent_hasNoGroupsNorEnd() {
    var ride =
        event(
            NotificationType.RIDE_PUBLISHED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    String text = text(messages().forEvent(ride, MATTERMOST, "fr", null));
    assertFalse(text.contains("Groupes"), text);
    var trip =
        event(
            NotificationType.TRIP_PUBLISHED, NotificationSubjectType.TRIP, "2026-12-20T07:00:00Z");
    String tripText = text(messages().forEvent(trip, MATTERMOST, "fr", null));
    assertTrue(tripText.contains("Nouveau voyage publié."), tripText);
    assertFalse(tripText.contains("jusqu"), tripText);
  }

  @Test
  void webhook_newTrip_saysItsEnd_withYearWhenNotThisOne() {
    var trip =
        event(
            NotificationType.TRIP_PUBLISHED, NotificationSubjectType.TRIP, "2026-12-26T07:00:00Z");
    trip.setSubjectEndDate(java.time.LocalDate.parse("2027-01-03"));
    String text = text(messages().forEvent(trip, SLACK, "fr", null));
    assertTrue(text.contains("Nouveau voyage publié, jusqu'au dim. 3 janv. 2027."), text);
    trip.setSubjectEndDate(java.time.LocalDate.parse("2026-12-30"));
    assertTrue(text(messages().forEvent(trip, SLACK, "en", null)).contains("until Wed, Dec 30."));
  }

  @Test
  void webhook_postAndTripCancellation_haveTheirOwnText() {
    var post =
        event(
            NotificationType.POST_PUBLISHED, NotificationSubjectType.POST, "2026-12-16T09:00:00Z");
    assertTrue(
        text(messages().forEvent(post, SLACK, "fr", null))
            .contains("« Boucle » vient d'être publié."));
    var trip =
        event(
            NotificationType.TRIP_CANCELLED, NotificationSubjectType.TRIP, "2026-12-20T07:00:00Z");
    String t = text(messages().forEvent(trip, SLACK, "fr", null));
    assertTrue(t.contains("Le voyage du dim. 20 déc. · 08:00 est annulé."), t);
    assertFalse(t.contains("vous"), t);
  }

  @Test
  void webhook_genericJson_carriesGroupsAndEndDate_andNothingWhenUnknown() {
    var ride =
        event(
            NotificationType.RIDE_PUBLISHED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    ride.setGroupNameList(List.of("G1", "G2"));
    var mapper = tools.jackson.databind.json.JsonMapper.builder().build();
    var subject =
        mapper
            .readTree(messages().forEvent(ride, URI.create("https://example.org/h"), "fr", null))
            .get("subject");
    assertEquals("G2", subject.get("groups").get(1).asString());
    assertFalse(subject.has("endDate"));
    var trip =
        event(
            NotificationType.TRIP_PUBLISHED, NotificationSubjectType.TRIP, "2026-12-26T07:00:00Z");
    trip.setSubjectEndDate(java.time.LocalDate.parse("2027-01-03"));
    var tripSubject =
        mapper
            .readTree(messages().forEvent(trip, URI.create("https://example.org/h"), "fr", null))
            .get("subject");
    assertEquals("2027-01-03", tripSubject.get("endDate").asString());
    assertFalse(tripSubject.has("groups"));
  }

  /** A new ride abroad names its zone: the title's time alone would read as the team's. */
  @Test
  void webhookNewRide_abroad_namesTheZone() {
    Instant when = Instant.parse("2027-07-04T06:30:00Z");
    var rendered =
        texts.renderForWebhook(
            fr.pedalons.enums.NotificationType.RIDE_PUBLISHED,
            "fr",
            NotificationTexts.Zones.forTeam("Asia/Tokyo", "Europe/Paris"),
            null,
            "Equipe",
            "Boucle",
            when,
            null,
            "Pédalons",
            java.util.List.of(),
            null);
    assertTrue(rendered.body().contains("heure de Tokyo"), rendered.body());
    var home =
        texts.renderForWebhook(
            fr.pedalons.enums.NotificationType.RIDE_PUBLISHED,
            "fr",
            NotificationTexts.Zones.forTeam("Europe/Paris", "Europe/Paris"),
            null,
            "Equipe",
            "Boucle",
            when,
            null,
            "Pédalons",
            java.util.List.of(),
            null);
    assertEquals("Nouvelle sortie publiée.", home.body());
  }
}
