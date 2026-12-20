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

  /** The link of every channel: the stage a comment is on, else the trip (MOB-273). */
  @Test
  void aStageComment_linksToTheStage() {
    assertEquals(
        "/teams/club/trips/alpes/stages/etape-2",
        NotificationLinks.notificationPath(
            NotificationSubjectType.TRIP, "club", "alpes", "etape-2"));
    assertEquals(
        "/teams/club/trips/alpes",
        NotificationLinks.notificationPath(NotificationSubjectType.TRIP, "club", "alpes", null));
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
    // « déc. » already ends on a dot: the sentence adds none.
    String thisYear = text(messages().forEvent(trip, SLACK, "fr", null));
    assertTrue(thisYear.contains("jusqu'au mer. 30 déc."), thisYear);
    assertFalse(thisYear.contains("déc.."), thisYear);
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

  /** The lexicon says « publication », never « article » (docs/LEDGER_*.md WEB-349). */
  @Test
  void webhook_testMessage_saysPublications() {
    String fr = text(messages().test(SLACK, "fr", "N Peloton", "Pédalons"));
    assertTrue(fr.contains("sorties, voyages et publications publiés"), fr);
    assertFalse(fr.contains("article"), fr);
    String en = text(messages().test(SLACK, "en", "N Peloton", "Pédalons"));
    assertTrue(en.contains("posts"), en);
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

  /** The channel may be read by people who are not members: no format says who acted (NOTIF-24). */
  @Test
  void webhook_neverNamesWhoActed_inAnyFormat() {
    var mapper = tools.jackson.databind.json.JsonMapper.builder().build();
    var rideCancelled =
        event(
            NotificationType.RIDE_CANCELLED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    var tripCancelled =
        event(
            NotificationType.TRIP_CANCELLED, NotificationSubjectType.TRIP, "2026-12-20T07:00:00Z");
    var rideUpdated =
        event(NotificationType.RIDE_UPDATED, NotificationSubjectType.RIDE, "2026-12-20T07:00:00Z");
    rideUpdated.setChangeList(List.of(NotificationChange.DATE_TIME));
    for (var e : List.of(rideCancelled, tripCancelled, rideUpdated)) {
      e.setActorName("Léa Martin");
      for (String language : NotificationTexts.languages()) {
        for (URI url : List.of(MATTERMOST, SLACK, DISCORD, GENERIC)) {
          String json = messages().forEvent(e, url, language, null);
          assertFalse(json.contains("Léa"), json);
          assertFalse(json.contains("Martin"), json);
        }
        var root = mapper.readTree(messages().forEvent(e, GENERIC, language, null));
        assertFalse(root.has("actorName"), root.toString());
      }
    }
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

  // ------------------------------------------------------- team comments webhook (NOTIF-23)

  private static final URI DISCORD = URI.create("https://discord.com/api/webhooks/1/abc");
  private static final URI GENERIC = URI.create("https://example.org/h");

  private static fr.pedalons.domain.notification.NotificationEventEntry commentEvent(
      NotificationType type, NotificationSubjectType subjectType) {
    var e = event(type, subjectType, "2026-12-20T07:00:00Z");
    e.setSubjectName("N-Peloton #685");
    e.setSubjectSlug("n-peloton-685");
    // The author is on the event for the inbox; the comments webhook must never read it.
    e.setActorName("Léa Martin");
    return e;
  }

  private static TeamWebhookMessages.RelayedComment comment(String text, boolean reply) {
    return new TeamWebhookMessages.RelayedComment(
        7L, text, reply, Instant.parse("2026-12-16T08:59:00Z"), null, null, null, null);
  }

  private static TeamWebhookMessages.RelayedComment stageComment(String text) {
    return new TeamWebhookMessages.RelayedComment(
        7L,
        text,
        false,
        Instant.parse("2026-12-16T08:59:00Z"),
        "etape-2",
        "Annecy - Chambéry",
        Instant.parse("2026-12-21T07:00:00Z"),
        "Europe/Paris");
  }

  private String commentJson(URI url, String language, TeamWebhookMessages.RelayedComment comment) {
    var e = commentEvent(NotificationType.COMMENT_ON_MY_PUBLICATION, NotificationSubjectType.RIDE);
    return messages().forComment(e, comment, url, language, null);
  }

  @Test
  void commentWebhook_slack_quotesTheText_linksToReply_neverNamesTheAuthor() {
    for (URI url : List.of(SLACK, MATTERMOST, DISCORD, GENERIC)) {
      for (String language : List.of("fr", "en")) {
        String json =
            commentJson(url, language, comment("Je prends des chambres\nqui en veut ?", false));
        assertFalse(json.contains("Léa"), json);
        assertFalse(json.contains("Martin"), json);
        assertFalse(json.toLowerCase().contains("vous"), json);
        assertFalse(json.contains("you"), json);
      }
    }
    String slack =
        text(commentJson(SLACK, "fr", comment("Je prends des chambres\nqui en veut ?", false)));
    assertEquals(
        "*Nouveau commentaire sur la sortie « N-Peloton #685 » du dim. 20 déc.*\n"
            + "> Je prends des chambres\n"
            + "> qui en veut ?\n"
            + "<https://www.pedalons.fr/teams/n-peloton/rides/n-peloton-685|Répondre>",
        slack);
  }

  @Test
  void commentWebhook_mattermost_breaksMentions_escapesMarkdown_keepsUrls() {
    String text =
        text(
            commentJson(
                MATTERMOST,
                "fr",
                comment(
                    "Salut @channel, *gras* et https://ex.com/a_b?x=1&y=2 voilà"
                        + " https://www.google.com/maps/place/Col/@45.89,6.12,15z",
                    false)));
    assertTrue(text.contains("@\u200Bchannel"), text);
    assertFalse(text.contains("@channel"), text);
    assertTrue(text.contains("\\*gras\\*"), text);
    // The address is left whole, its underscore unescaped: the link still works.
    assertTrue(text.contains("https://ex.com/a_b?x=1&amp;y=2"), text);
    // A coordinate "@" is not a mention: the map link stays clickable.
    assertTrue(text.contains("/maps/place/Col/@45.89,6.12,15z"), text);
  }

  @Test
  void commentWebhook_discord_escapesMaskedLinksAndHeadings_keepsUrls_noMentions() {
    String json =
        commentJson(
            DISCORD,
            "fr",
            comment(
                "[Résultats](https://phishing.example/x)\n# TITRE\nvoir https://ex.com/a_b",
                false));
    var root = tools.jackson.databind.json.JsonMapper.builder().build().readTree(json);
    String content = root.get("content").asString();
    assertTrue(content.contains("\\[Résultats\\]("), content);
    assertTrue(content.contains("> \\# TITRE"), content);
    assertTrue(content.contains("https://ex.com/a_b"), content);
    assertEquals(0, root.get("allowed_mentions").get("parse").size());
    // The link to reply is wrapped so Discord shows no preview.
    assertTrue(
        content.endsWith(
            "Pour répondre : <https://www.pedalons.fr/teams/n-peloton/rides/n-peloton-685>"),
        content);
  }

  @Test
  void commentWebhook_discord_staysUnder2000_withTheLinkWhole() {
    String long5000 = "Bonne route 🚴 ".repeat(400);
    String json = commentJson(DISCORD, "fr", comment(long5000, true));
    String content =
        tools.jackson.databind.json.JsonMapper.builder()
            .build()
            .readTree(json)
            .get("content")
            .asString();
    assertTrue(content.length() <= 2000, "length " + content.length());
    assertTrue(content.contains("…"), content);
    assertTrue(
        content.endsWith("<https://www.pedalons.fr/teams/n-peloton/rides/n-peloton-685>"), content);
  }

  @Test
  void commentWebhook_userQuoteMarker_cannotOpenAQuote() {
    for (URI url : List.of(SLACK, MATTERMOST)) {
      String text = text(commentJson(url, "fr", comment("> citation\nfin", false)));
      assertTrue(text.contains("> &gt; citation\n> fin"), text);
    }
  }

  @Test
  void commentWebhook_reply_saysSo() {
    String slack = text(commentJson(SLACK, "fr", comment("Ok", true)));
    assertTrue(slack.contains("\n_En réponse à un commentaire_\n> Ok\n"), slack);
    String none = text(commentJson(SLACK, "fr", comment("Ok", false)));
    assertFalse(none.contains("En réponse"), none);
    String discord = commentJson(DISCORD, "fr", comment("Ok", true));
    assertTrue(discord.contains("*En réponse à un commentaire*"), discord);
  }

  @Test
  void commentWebhook_stage_namesStageAndTrip_andLinksToTheStage() {
    var e = commentEvent(NotificationType.COMMENT_ON_MY_PUBLICATION, NotificationSubjectType.TRIP);
    e.setSubjectSlug("alpes");
    e.setSubjectName("Alpes");
    String text = text(messages().forComment(e, stageComment("Beau profil"), SLACK, "fr", null));
    assertTrue(
        text.startsWith(
            "*Nouveau commentaire sur l'étape « Annecy - Chambéry » du lun. 21 déc., voyage « Alpes"
                + " »*"),
        text);
    assertTrue(
        text.contains(
            "<https://www.pedalons.fr/teams/n-peloton/trips/alpes/stages/etape-2|Répondre>"),
        text);
  }

  @Test
  void commentWebhook_english() {
    String slack = text(commentJson(SLACK, "en", comment("Count me in!", true)));
    assertEquals(
        "*New comment on the ride \"N-Peloton #685\" (Sun, Dec 20)*\n"
            + "_In reply to a comment_\n"
            + "> Count me in!\n"
            + "<https://www.pedalons.fr/teams/n-peloton/rides/n-peloton-685|Reply>",
        slack);
    String discord = commentJson(DISCORD, "en", comment("Count me in!", false));
    assertTrue(discord.contains("To reply: <https://"), discord);
  }

  @Test
  void commentWebhook_noDate() {
    var e = commentEvent(NotificationType.COMMENT_ON_MY_PUBLICATION, NotificationSubjectType.RIDE);
    e.setSubjectDateTime(null);
    String text = text(messages().forComment(e, comment("Ok", false), SLACK, "fr", null));
    assertTrue(text.startsWith("*Nouveau commentaire sur la sortie « N-Peloton #685 »*"), text);
  }

  @Test
  void commentText_cutsAt1500CodePoints_withoutSplittingAnEmoji() {
    String emojis = "🚴".repeat(1600);
    String cut = TeamWebhookMessages.commentText(emojis, TeamWebhookMessages.COMMENT_TEXT_MAX);
    assertEquals(1501, cut.codePointCount(0, cut.length()));
    assertTrue(cut.endsWith("🚴…"), cut.substring(cut.length() - 6));
    assertEquals("a\n\nb", TeamWebhookMessages.commentText("  a\r\n\r\n\r\n\n\nb \n", 1500));
  }

  @Test
  void commentWebhook_genericJson_hasNoAuthorKey_andCarriesTheWholeText() {
    String whole = "x".repeat(3000);
    String json = commentJson(GENERIC, "fr", comment(whole, true));
    var root = tools.jackson.databind.json.JsonMapper.builder().build().readTree(json);
    assertEquals("COMMENT", root.get("type").asString());
    assertFalse(root.has("actorName"), json);
    assertFalse(json.contains("Léa"), json);
    assertEquals(3000, root.get("text").asString().length());
    assertTrue(root.get("comment").get("reply").asBoolean());
    assertEquals(
        "https://www.pedalons.fr/teams/n-peloton/rides/n-peloton-685",
        root.get("comment").get("url").asString());
    assertEquals("RIDE", root.get("subject").get("type").asString());
    assertFalse(root.has("stage"), json);
    String staged =
        messages()
            .forComment(
                commentEvent(NotificationType.COMMENT_REPLY, NotificationSubjectType.TRIP),
                stageComment("Ok"),
                GENERIC,
                "fr",
                null);
    var stage =
        tools.jackson.databind.json.JsonMapper.builder().build().readTree(staged).get("stage");
    assertEquals("etape-2", stage.get("slug").asString());
  }

  @Test
  void commentsTest_message_inEachFormat() {
    for (URI url : List.of(SLACK, MATTERMOST, DISCORD, GENERIC)) {
      String json = messages().commentsTest(url, "fr", "N-Peloton", "Pédalons");
      assertTrue(json.contains("Webhook des commentaires de N-Peloton branché"), json);
      assertFalse(json.toLowerCase().contains("vous"), json);
    }
    assertTrue(
        messages()
            .commentsTest(GENERIC, "en", "N-Peloton", "Pédalons")
            .contains("\"type\":\"TEST\""));
  }
}
