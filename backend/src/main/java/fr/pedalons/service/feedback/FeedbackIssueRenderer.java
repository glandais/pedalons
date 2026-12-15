package fr.pedalons.service.feedback;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.feedback.ErrorOccurrence;
import fr.pedalons.domain.feedback.ErrorSignature;
import fr.pedalons.domain.feedback.FeedbackReport;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientErrorDto;
import fr.pedalons.dto.feedback.request.ClientLogEntryDto;
import fr.pedalons.enums.FeedbackKind;
import fr.pedalons.repository.feedback.ErrorOccurrenceRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Turns feedback rows into GitHub issues and comments — in French, for the maintainers who triage
 * them.
 *
 * <p>The member is named by id and domain only, never by address: whoever qualifies the issue looks
 * them up in the database if they need to. The member's message is redacted here, the rest was when
 * it was stored.
 *
 * <p>What a visitor without a session wrote comes from anyone at all (docs/LEDGER_*.md ISSUE-5): it
 * goes into a code block, where no mention notifies, no image loads, and whoever reads the issue —
 * a person or an agent — sees quoted text rather than instructions. Its title holds none of it:
 * GitHub renders a title outside any block, so it is made of what the server knows (kind, platform,
 * reduced screen, an error type shaped like an identifier) and never of the visitor's words or of an
 * error message, which anyone can make up.
 */
@ApplicationScoped
public class FeedbackIssueRenderer {

  /** GitHub refuses a body over 65 536 characters. The log is cut first, oldest entries first. */
  static final int MAX_BODY = 60_000;

  private static final int TITLE_EXCERPT = 80;

  /** An error type kept in a visitor's title: an identifier, nothing a sentence could hide in. */
  private static final Pattern ERROR_TYPE = Pattern.compile("[A-Za-z_$][A-Za-z0-9_$.]{0,79}");

  private static final DateTimeFormatter DATE =
      DateTimeFormatter.ofPattern("d MMM yyyy HH:mm", Locale.FRENCH)
          .withZone(ZoneId.of("Europe/Paris"));

  @Inject ObjectMapper objectMapper;

  public record Issue(String title, String body, List<String> labels) {}

  public Issue feedback(FeedbackReport report, @Nullable Integer signatureIssue) {
    ClientContextDto context = read(report.getContext(), ClientContextDto.class);
    @Nullable ClientErrorDto error =
        report.getError() == null ? null : read(report.getError(), ClientErrorDto.class);
    @Nullable String message =
        report.getMessage() == null ? null : LogRedactor.redact(report.getMessage());
    String kind = report.getKind() == FeedbackKind.BUG ? "Bug" : "Suggestion";
    String platform = report.getPlatform().name().toLowerCase(Locale.ROOT);
    boolean visitor = report.getUser() == null;

    StringBuilder head = new StringBuilder();
    if (message == null) {
      head.append(visitor ? "_Pas de description._" : "_Pas de description du membre._");
    } else {
      head.append(visitor ? block(message) : quote(message));
    }
    head.append("\n\n");
    head.append(contextTable(context, report.getDomain().getDomain(), report.getUser()));
    head.append(
        row(
            "Signalement",
            code(TsidUtils.toString(report.getId())) + " · " + date(report.getCreatedAt())));
    head.append('\n');
    if (error != null) {
      head.append("### Erreur\n\n");
      if (signatureIssue != null) {
        head.append("Remontée automatique de la même erreur : #")
            .append(signatureIssue)
            .append("\n\n");
      }
      head.append(errorBlock(error, visitor));
    }
    if (report.getLogs() == null) {
      head.append(
          visitor
              ? "_Les informations techniques n'ont pas été jointes._\n"
              : "_Le membre n'a pas joint les informations techniques._\n");
    }
    String body = withLogs(head.toString(), logs(report.getLogs()));
    return new Issue(
        "["
            + kind
            + "]["
            + platform
            + "] "
            + (visitor ? visitorTitle(error, context) : excerpt(title(message, error, context))),
        body,
        labels(
            visitor,
            "feedback",
            kind.toLowerCase(Locale.ROOT),
            platform,
            report.getDomain().getDomain()));
  }

  /** The member's words; without them, the error they reported from, or the screen at least. */
  private static String title(
      @Nullable String message, @Nullable ClientErrorDto error, ClientContextDto context) {
    if (message != null) {
      return message;
    }
    if (error != null) {
      return error.type() + ": " + error.message();
    }
    return context.route() == null ? "Sans description" : "Sans description, " + context.route();
  }

  /** « Sans session · TypeError · /connexion »: nothing the visitor typed. */
  private static String visitorTitle(@Nullable ClientErrorDto error, ClientContextDto context) {
    StringBuilder t = new StringBuilder("Sans session");
    if (error != null) {
      t.append(" · ").append(errorType(error));
    }
    if (context.route() != null) {
      t.append(" · ").append(VisitorRedactor.route(context.route()));
    }
    return t.toString();
  }

  static String errorType(ClientErrorDto error) {
    String type = error.type().strip();
    return ERROR_TYPE.matcher(type).matches() ? type : "Erreur";
  }

  public Issue signature(ErrorSignature signature, ErrorOccurrence occurrence) {
    ClientContextDto context = read(occurrence.getContext(), ClientContextDto.class);
    ClientErrorDto error = read(occurrence.getError(), ClientErrorDto.class);
    String platform = signature.getPlatform().name().toLowerCase(Locale.ROOT);
    boolean visitor = occurrence.getUser() == null;

    StringBuilder head = new StringBuilder();
    head.append("Remontée automatique d'une erreur non gérée, empreinte ")
        .append(code(signature.getFingerprint().substring(0, 12)))
        .append(
            ". Les occurrences suivantes sont récapitulées une fois par jour en commentaire.\n\n");
    head.append(contextTable(context, occurrence.getDomain().getDomain(), occurrence.getUser()));
    head.append(row("Première occurrence", date(signature.getFirstSeenAt())));
    head.append(row("Occurrences", String.valueOf(signature.getOccurrenceCount())));
    head.append('\n');
    head.append("### Erreur\n\n").append(errorBlock(error, visitor));
    String body = withLogs(head.toString(), logs(occurrence.getLogs()));
    return new Issue(
        // From the occurrence shown, not signature.title: the first caller, maybe a visitor, wrote
        // it.
        "[crash]["
            + platform
            + "] "
            + (visitor
                ? errorType(error) + " · sans session"
                : excerpt(error.type() + ": " + error.message())),
        body,
        // The signature spans domains; the label is the one of the occurrence shown, which tells
        // staging from prod when both publish to the same repository.
        labels(visitor, "crash", platform, occurrence.getDomain().getDomain()));
  }

  public String summary(Instant since, ErrorOccurrenceRepository.Summary summary) {
    return "**+"
        + summary.occurrences()
        + " occurrence"
        + (summary.occurrences() > 1 ? "s" : "")
        + "** depuis le "
        + date(since)
        + reporters(summary)
        + ". Versions : "
        + String.join(", ", summary.versions())
        + ".";
  }

  /** « , 2 membres, 3 occurrences sans session ». */
  private static String reporters(ErrorOccurrenceRepository.Summary summary) {
    long visitors = summary.visitorOccurrences();
    StringBuilder s = new StringBuilder();
    if (summary.users() > 0 || visitors == 0) {
      s.append(", ").append(summary.users()).append(summary.users() > 1 ? " membres" : " membre");
    }
    if (visitors > 0) {
      s.append(", ")
          .append(visitors)
          .append(visitors > 1 ? " occurrences" : " occurrence")
          .append(" sans session");
    }
    return s.toString();
  }

  public String regression(ErrorSignature signature) {
    return "Réapparue en version **"
        + signature.getRegressionVersion()
        + "** après la fermeture de l'issue (versions connues à la fermeture : "
        + String.join(", ", signature.getVersionsAtClose())
        + "). Rouverte automatiquement.";
  }

  public String linkedFeedback(int feedbackIssue, boolean visitor) {
    return (visitor ? "Une personne sans session" : "Un membre")
        + " a signalé cette erreur : #"
        + feedbackIssue;
  }

  // ------------------------------------------------------------------ blocks

  private String contextTable(ClientContextDto c, String domain, @Nullable User user) {
    StringBuilder t = new StringBuilder("| | |\n|---|---|\n");
    String version = c.appVersion() + (c.buildNumber() == null ? "" : " (" + c.buildNumber() + ")");
    t.append(row("Plateforme", c.platform().name().toLowerCase(Locale.ROOT)));
    t.append(row("Version", version));
    t.append(row("OS", c.osVersion()));
    t.append(row("Appareil", c.device()));
    t.append(row("Navigateur", c.userAgent()));
    t.append(row("Écran", c.route() == null ? null : code(c.route())));
    t.append(row("Équipe", c.teamSlug()));
    t.append(row("Langue / fuseau", join(c.locale(), c.timezone())));
    t.append(row("Domaine", domain));
    t.append(row("Membre", user == null ? "Sans session" : code(TsidUtils.toString(user.getId()))));
    return t.toString();
  }

  private String errorBlock(ClientErrorDto error, boolean visitor) {
    StringBuilder b = new StringBuilder();
    if (visitor) {
      b.append(block(error.type() + ": " + error.message())).append("\n\n");
    } else {
      b.append("**")
          .append(cell(error.type()))
          .append("** : ")
          .append(cell(error.message()))
          .append("\n\n");
    }
    if (error.stack() != null && !error.stack().isBlank()) {
      b.append(details("Pile d'appels", error.stack()));
    }
    return b.toString();
  }

  /** Appends as many of the most recent log entries as the body limit allows. */
  private String withLogs(String head, List<ClientLogEntryDto> logs) {
    if (logs.isEmpty()) {
      return head;
    }
    List<String> lines = new ArrayList<>();
    for (ClientLogEntryDto e : logs) {
      lines.add(e.ts() + " " + e.level() + " [" + e.source() + "] " + e.message());
    }
    int budget = MAX_BODY - head.length() - 200;
    int from = 0;
    int size = lines.stream().mapToInt(l -> l.length() + 1).sum();
    while (from < lines.size() && size > budget) {
      size -= lines.get(from).length() + 1;
      from++;
    }
    if (from == lines.size()) {
      return head;
    }
    String summary =
        "Journal ("
            + (lines.size() - from)
            + " entrées"
            + (from > 0 ? ", " + from + " plus anciennes coupées" : "")
            + ")";
    return head + details(summary, String.join("\n", lines.subList(from, lines.size())));
  }

  private static String details(String summary, String content) {
    return "<details><summary>" + summary + "</summary>\n\n" + block(content) + "\n</details>\n\n";
  }

  private static String block(String content) {
    String fence = fence(content);
    return fence + "\n" + content + "\n" + fence;
  }

  private static List<String> labels(boolean visitor, String... labels) {
    List<String> all = new ArrayList<>(List.of(labels));
    if (visitor) {
      all.add("visitor");
    }
    return all;
  }

  /** A fence longer than any backtick run of the content, so a log cannot close it. */
  private static String fence(String content) {
    int longest = 0;
    int run = 0;
    for (char ch : content.toCharArray()) {
      run = ch == '`' ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    char[] f = new char[Math.max(3, longest + 1)];
    Arrays.fill(f, '`');
    return new String(f);
  }

  private static String row(String label, @Nullable String value) {
    return value == null || value.isBlank() ? "" : "| " + label + " | " + cell(value) + " |\n";
  }

  private static String cell(String value) {
    return value.replace("|", "\\|").replaceAll("\\R", " ");
  }

  private static String quote(String message) {
    return "> " + message.strip().replaceAll("\\R", "\n> ");
  }

  private static String code(String s) {
    return "`" + s.replace("`", "'") + "`";
  }

  private static @Nullable String join(@Nullable String a, @Nullable String b) {
    if (a == null) {
      return b;
    }
    return b == null ? a : a + " · " + b;
  }

  static String excerpt(String text) {
    String line = text.strip().replaceAll("\\s+", " ");
    return line.length() <= TITLE_EXCERPT ? line : line.substring(0, TITLE_EXCERPT - 1) + "…";
  }

  private static String date(Instant instant) {
    return DATE.format(instant);
  }

  private <T> T read(JsonNode node, Class<T> type) {
    try {
      return objectMapper.treeToValue(node, type);
    } catch (Exception e) {
      throw new IllegalStateException("Unreadable stored " + type.getSimpleName(), e);
    }
  }

  private List<ClientLogEntryDto> logs(@Nullable JsonNode node) {
    if (node == null || !node.isArray()) {
      return List.of();
    }
    List<ClientLogEntryDto> entries = new ArrayList<>();
    for (JsonNode entry : node) {
      entries.add(read(entry, ClientLogEntryDto.class));
    }
    return entries;
  }
}
