package fr.pedalons.service.notification;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.TeamWebhookKind;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.net.URI;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import java.util.function.UnaryOperator;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * What a team webhook receives, in the shape its URL calls for — see {@link TeamWebhookKind}. Texts
 * are the webhook's own where {@code TYPE.webhook.*} keys exist (NOTIF-21), else the e-mail's,
 * in the webhook's language.
 */
@ApplicationScoped
public class TeamWebhookMessages {

  /** Discord refuses a longer {@code content}. */
  private static final int DISCORD_MAX = 2000;

  /** Characters of a relayed comment, whatever the format (NOTIF-23). */
  static final int COMMENT_TEXT_MAX = 1500;

  /** An address in a comment: left alone by the Markdown escape, so the link still works. */
  private static final Pattern URL = Pattern.compile("https?://\\S+");

  @Inject NotificationTexts texts;
  @Inject ObjectMapper objectMapper;

  /**
   * The event, as the snapshot the fan-out froze on it. Expects a fanned-out event.
   *
   * <p>Its date reads in the subject's own zone, named when it is not the team's — the webhook's
   * audience is the team, and nobody's « chez vous » applies (docs/LEDGER_*.md API-60).
   * {@code teamTimezone} also dates a row fanned out before the subject's zone was frozen.
   *
   * <p>No format names who acted: the address is the team's choice and may be read by people who
   * are not members (docs/LEDGER_*.md NOTIF-24, API-144).
   */
  public String forEvent(
      NotificationEventEntry event, URI url, String language, @Nullable String teamTimezone) {
    NotificationTexts.Zones zones =
        NotificationTexts.Zones.forTeam(event.getSubjectTimezone(), teamTimezone);
    String teamName = Objects.requireNonNull(event.getTeamName());
    String subjectName = Objects.requireNonNull(event.getSubjectName());
    NotificationTexts.Rendered rendered =
        texts.renderForWebhook(
            event.getType(),
            language,
            zones,
            event.getActorName(),
            teamName,
            subjectName,
            event.getSubjectDateTime(),
            event.getExcerpt(),
            Objects.requireNonNull(event.getSiteName()),
            webhookChanges(event),
            event.getSubjectEndDate());
    java.util.List<String> groups = announcedGroups(event);
    String groupsLine = groups.size() >= 2 ? texts.webhookGroupsLine(language, groups) : null;
    String link =
        event.getBaseUrl()
            + NotificationLinks.subjectPath(
                Objects.requireNonNull(event.getSubjectType()),
                Objects.requireNonNull(event.getTeamSlug()),
                Objects.requireNonNull(event.getSubjectSlug()));
    return switch (TeamWebhookKind.of(url)) {
      case SLACK ->
          slack(rendered.title(), withGroups(rendered.body(), groupsLine), link, rendered.cta());
      case MATTERMOST ->
          mattermost(
              rendered.title(), withGroups(rendered.body(), groupsLine), link, rendered.cta());
      case DISCORD -> discord(rendered.title(), withGroups(rendered.body(), groupsLine), link);
      case GENERIC -> {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("type", event.getType().name());
        root.put("eventId", TsidUtils.toString(event.getId()));
        root.put("createdAt", event.getCreatedAt().toString());
        ObjectNode team = root.putObject("team");
        team.put("slug", event.getTeamSlug());
        team.put("name", teamName);
        ObjectNode subject = root.putObject("subject");
        subject.put("type", Objects.requireNonNull(event.getSubjectType()).name());
        subject.put("slug", event.getSubjectSlug());
        subject.put("name", subjectName);
        subject.put(
            "dateTime",
            event.getSubjectDateTime() == null ? null : event.getSubjectDateTime().toString());
        subject.put(
            "timezone", event.getSubjectDateTime() == null ? null : zones.subject().getId());
        subject.put("url", link);
        if (!groups.isEmpty()) {
          ArrayNode names = subject.putArray("groups");
          groups.forEach(names::add);
        }
        if (event.getSubjectEndDate() != null) {
          subject.put("endDate", event.getSubjectEndDate().toString());
        }
        ArrayNode changes = root.putArray("changes");
        for (NotificationChange change : webhookChanges(event)) {
          changes.add(change.name());
        }
        root.put("title", rendered.title());
        root.put("text", rendered.body());
        yield write(root);
      }
    };
  }

  /**
   * The group names a new ride's announcement lists; empty for any other type and for an event
   * fanned out before they were frozen.
   */
  private static java.util.List<String> announcedGroups(NotificationEventEntry event) {
    return event.getType() == fr.pedalons.enums.NotificationType.RIDE_PUBLISHED
        ? event.groupNameList()
        : java.util.List.of();
  }

  private static String withGroups(String body, @Nullable String groupsLine) {
    return groupsLine == null ? body : body + "\n" + groupsLine;
  }

  /**
   * The team channel hears of a date or a place only: a route arriving for a group, or replacing
   * its route, is a matter for its riders (WEB-253, NOTIF-31).
   */
  private static java.util.List<NotificationChange> webhookChanges(NotificationEventEntry event) {
    return event.changeList().stream()
        .filter(c -> c != NotificationChange.ROUTE && c != NotificationChange.ROUTE_CHANGED)
        .toList();
  }

  /**
   * A comment as the team's comments webhook posts it, read again from the database when it is
   * sent. It carries no author: neither this record nor the messages below ever name who wrote it
   * — the channel may be read by people who are not members (NOTIF-23, docs/LEDGER_*.md API-144).
   * The stage fields are set for the thread of a trip's stage.
   */
  public record RelayedComment(
      long id,
      String text,
      boolean reply,
      Instant createdAt,
      @Nullable String stageSlug,
      @Nullable String stageName,
      @Nullable Instant stageDateTime,
      @Nullable String stageTimezone) {}

  /**
   * A relayed comment in the shape its URL calls for: the ride, trip or stage it is on, its text
   * quoted, the link to reply. Never reads the event's {@code actorName}.
   */
  public String forComment(
      NotificationEventEntry event,
      RelayedComment comment,
      URI url,
      String language,
      @Nullable String teamTimezone) {
    NotificationTexts.Zones zones =
        NotificationTexts.Zones.forTeam(event.getSubjectTimezone(), teamTimezone);
    NotificationSubjectType subjectType = Objects.requireNonNull(event.getSubjectType());
    String teamSlug = Objects.requireNonNull(event.getTeamSlug());
    String subjectSlug = Objects.requireNonNull(event.getSubjectSlug());
    String baseUrl = Objects.requireNonNull(event.getBaseUrl());
    String title =
        texts.webhookCommentTitle(
            language,
            subjectType,
            Objects.requireNonNull(event.getSubjectName()),
            event.getSubjectDateTime(),
            comment.stageName(),
            comment.stageDateTime(),
            comment.stageTimezone(),
            zones);
    String subjectLink =
        baseUrl + NotificationLinks.subjectPath(subjectType, teamSlug, subjectSlug);
    String replyLink =
        comment.stageSlug() == null
            ? subjectLink
            : baseUrl + NotificationLinks.stagePath(teamSlug, subjectSlug, comment.stageSlug());
    String replyLine =
        comment.reply() ? texts.webhookCommentText(language, "reply", Map.of()) : null;
    String cta = texts.webhookCommentText(language, "cta", Map.of());
    String text = normalize(comment.text());
    String cut = cut(text, COMMENT_TEXT_MAX);
    return switch (TeamWebhookKind.of(url)) {
      case SLACK -> {
        StringBuilder out = new StringBuilder("*").append(slackEscape(title)).append("*\n");
        if (replyLine != null) {
          out.append('_').append(slackEscape(replyLine)).append("_\n");
        }
        out.append(
                quote(
                    escapeOutsideUrls(cut, TeamWebhookMessages::slackEscape, s -> slackEscape(s))))
            .append("\n<")
            .append(replyLink)
            .append('|')
            .append(slackEscape(cta))
            .append('>');
        yield textPayload(out.toString());
      }
      case MATTERMOST -> {
        StringBuilder out = new StringBuilder("**").append(mattermostEscape(title)).append("**\n");
        if (replyLine != null) {
          out.append('_').append(mattermostEscape(replyLine)).append("_\n");
        }
        out.append(
                quote(
                    escapeOutsideUrls(
                        cut,
                        TeamWebhookMessages::mattermostEscape,
                        s -> slackEscape(s).replaceAll("@(?=\\p{L})", "@\u200B"))))
            .append("\n<")
            .append(replyLink)
            .append('|')
            .append(mattermostEscape(cta))
            .append('>');
        yield textPayload(out.toString());
      }
      case DISCORD -> discordComment(title, replyLine, text, replyLink, language);
      case GENERIC -> {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("type", "COMMENT");
        root.put("eventId", TsidUtils.toString(event.getId()));
        root.put("createdAt", event.getCreatedAt().toString());
        ObjectNode team = root.putObject("team");
        team.put("slug", teamSlug);
        team.put("name", Objects.requireNonNull(event.getTeamName()));
        ObjectNode subject = root.putObject("subject");
        subject.put("type", subjectType.name());
        subject.put("slug", subjectSlug);
        subject.put("name", event.getSubjectName());
        subject.put(
            "dateTime",
            event.getSubjectDateTime() == null ? null : event.getSubjectDateTime().toString());
        subject.put(
            "timezone", event.getSubjectDateTime() == null ? null : zones.subject().getId());
        subject.put("url", subjectLink);
        if (comment.stageSlug() != null) {
          ObjectNode stage = root.putObject("stage");
          stage.put("slug", comment.stageSlug());
          stage.put("name", comment.stageName());
          stage.put(
              "dateTime",
              comment.stageDateTime() == null ? null : comment.stageDateTime().toString());
        }
        ObjectNode node = root.putObject("comment");
        node.put("id", TsidUtils.toString(comment.id()));
        node.put("reply", comment.reply());
        node.put("createdAt", comment.createdAt().toString());
        node.put("url", replyLink);
        root.put("title", title);
        root.put("text", text);
        yield write(root);
      }
    };
  }

  /**
   * Discord's {@code content} is capped at 2000: it is the text that gives way, never the title or
   * the link to reply. Measured in {@code String.length()} (UTF-16 units), which is stricter than
   * Discord's own count.
   */
  private String discordComment(
      String title, @Nullable String replyLine, String text, String link, String language) {
    String head = "**" + discordEscape(title) + "**\n";
    if (replyLine != null) {
      head += "*" + discordEscape(replyLine) + "*\n";
    }
    String tail =
        "\n" + texts.webhookCommentText(language, "ctaLine", Map.of("link", "<" + link + ">"));
    int limit = Math.min(COMMENT_TEXT_MAX, text.codePointCount(0, text.length()));
    String content;
    while (true) {
      String quoted =
          limit <= 0
              ? ""
              : quote(
                  escapeOutsideUrls(cut(text, limit), TeamWebhookMessages::discordEscape, s -> s));
      content = head + quoted + tail;
      if (content.length() <= DISCORD_MAX || limit <= 0) {
        break;
      }
      limit -= Math.max(10, (content.length() - DISCORD_MAX) / 2);
    }
    ObjectNode root = objectMapper.createObjectNode();
    root.put("content", content);
    root.putObject("allowed_mentions").putArray("parse");
    return write(root);
  }

  /** The message "Test" sends for the comments webhook, in the same four formats. */
  public String commentsTest(URI url, String language, String teamName, String siteName) {
    String title = texts.webhookCommentsTestText(language, "title", teamName, siteName);
    String body = texts.webhookCommentsTestText(language, "body", teamName, siteName);
    return switch (TeamWebhookKind.of(url)) {
      case SLACK -> slack(title, body, null, null);
      case MATTERMOST -> mattermost(title, body, null, null);
      case DISCORD -> discord(title, body, null);
      case GENERIC -> {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("type", "TEST");
        root.put("title", title);
        root.put("text", body);
        yield write(root);
      }
    };
  }

  /** {@code \r\n} to {@code \n}, stripped, three line breaks or more brought back to two. */
  static String normalize(String content) {
    return content.replace("\r\n", "\n").replace('\r', '\n').strip().replaceAll("\n{3,}", "\n\n");
  }

  /** Cut at {@code max} code points — never inside an emoji — and marked with an ellipsis. */
  static String cut(String text, int max) {
    if (text.codePointCount(0, text.length()) <= max) {
      return text;
    }
    return text.substring(0, text.offsetByCodePoints(0, max)).stripTrailing() + "…";
  }

  /** A comment's text, normalized and cut at {@code max} code points. */
  static String commentText(String content, int max) {
    return cut(normalize(content), max);
  }

  /** {@code > } on every line, empty ones included — applied after the escape. */
  private static String quote(String escaped) {
    return "> " + escaped.replace("\n", "\n> ");
  }

  /**
   * Escapes the text between addresses with {@code textEscape} and the addresses with {@code
   * urlEscape}: escaping an underscore inside a pasted link would break it.
   */
  static String escapeOutsideUrls(
      String text, UnaryOperator<String> textEscape, UnaryOperator<String> urlEscape) {
    StringBuilder out = new StringBuilder();
    java.util.regex.Matcher m = URL.matcher(text);
    int last = 0;
    while (m.find()) {
      out.append(textEscape.apply(text.substring(last, m.start())));
      out.append(urlEscape.apply(m.group()));
      last = m.end();
    }
    return out.append(textEscape.apply(text.substring(last))).toString();
  }

  /**
   * Markdown Discord renders: emphasis, strikethrough, code, spoilers, masked links and headings
   * (a member must not write a link that hides its target, nor a giant title).
   */
  static String discordEscape(String text) {
    return text.replaceAll("([\\\\*_~`|\\[\\]#])", "\\\\$1");
  }

  private String textPayload(String text) {
    ObjectNode root = objectMapper.createObjectNode();
    root.put("text", text);
    return write(root);
  }

  /** The message "Test" sends, so an administrator can see the channel is wired. */
  public String test(URI url, String language, String teamName, String siteName) {
    String title = texts.webhookTestText(language, "title", teamName, siteName);
    String body = texts.webhookTestText(language, "body", teamName, siteName);
    return switch (TeamWebhookKind.of(url)) {
      case SLACK -> slack(title, body, null, null);
      case MATTERMOST -> mattermost(title, body, null, null);
      case DISCORD -> discord(title, body, null);
      case GENERIC -> {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("type", "TEST");
        root.put("title", title);
        root.put("text", body);
        yield write(root);
      }
    };
  }

  private String slack(String title, String body, @Nullable String link, @Nullable String cta) {
    StringBuilder text = new StringBuilder("*").append(slackEscape(title)).append("*\n");
    text.append(slackEscape(body));
    if (link != null && cta != null) {
      text.append("\n<").append(link).append('|').append(slackEscape(cta)).append('>');
    }
    ObjectNode root = objectMapper.createObjectNode();
    root.put("text", text.toString());
    return write(root);
  }

  /**
   * Slack's payload, as Mattermost's compatibility layer reads it: {@code <url|label>} links work,
   * but a single asterisk is italics there, and {@code @channel}, {@code @here} and {@code @all}
   * written in the text notify the whole channel — so every {@code @} gets a zero-width space after
   * it, and the Markdown a ride name might contain is escaped.
   */
  private String mattermost(
      String title, String body, @Nullable String link, @Nullable String cta) {
    StringBuilder text = new StringBuilder("**").append(mattermostEscape(title)).append("**\n");
    text.append(mattermostEscape(body));
    if (link != null && cta != null) {
      text.append("\n<").append(link).append('|').append(mattermostEscape(cta)).append('>');
    }
    ObjectNode root = objectMapper.createObjectNode();
    root.put("text", text.toString());
    return write(root);
  }

  /** Markdown emphasis and code markers escaped, Slack's control characters too, mentions broken. */
  static String mattermostEscape(String text) {
    return slackEscape(text).replaceAll("([\\\\*_~`\\[\\]])", "\\\\$1").replace("@", "@\u200B");
  }

  private String discord(String title, String body, @Nullable String link) {
    String content = "**" + title + "**\n" + body + (link != null ? "\n" + link : "");
    if (content.length() > DISCORD_MAX) {
      content = content.substring(0, DISCORD_MAX - 1) + "…";
    }
    ObjectNode root = objectMapper.createObjectNode();
    root.put("content", content);
    // Nobody is pinged, whatever a ride name or a comment contains: no @everyone by accident.
    root.putObject("allowed_mentions").putArray("parse");
    return write(root);
  }

  /** The three characters Slack's mrkdwn treats as control. */
  static String slackEscape(String text) {
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
  }

  private String write(ObjectNode root) {
    try {
      return objectMapper.writeValueAsString(root);
    } catch (JacksonException e) {
      throw new IllegalStateException(e);
    }
  }
}
