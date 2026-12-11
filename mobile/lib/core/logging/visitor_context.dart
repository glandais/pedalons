import '../../api/generated/export.dart';

/// Ce que l'app envoie d'une personne **sans session** : rien de personnel
/// (docs/LEDGER_*.md ISSUE-11, après ISSUE-5 pour le site).
///
/// Le serveur reconstruit tout ceci par liste blanche quoi qu'il reçoive
/// (`VisitorRedactor`), et reste juge. C'est fait ici aussi pour que l'aperçu
/// montré avant l'envoi dise vrai : `VisitorRedactor`, `visitorContext.ts` (le
/// site) et ce fichier changent ensemble.
///
/// Gardés : plateforme, version (si elle a la forme `X.Y.Z`), système réduit à
/// sa version majeure (`Android 15`, `iOS 18`), premier segment de l'écran,
/// langue. Jamais : modèle, build, fuseau, équipe.

const int kVisitorMaxLogs = 50;

/// Ce que devient une version de l'app qui n'en est pas une.
const String kUnknownVersion = 'unknown';

const String _cut = '…';
final RegExp _segment = RegExp(r'^[a-z][a-z-]{0,39}$');
final RegExp _locale = RegExp(r'^[a-z]{2}(-[A-Za-z]{2,4})?$');
final RegExp _version = RegExp(r'^\d{1,4}\.\d{1,4}\.\d{1,4}$');
final RegExp _os = RegExp(r'^(Android|iOS|iPadOS) (\d{1,3})\b');

/// `GET /api/rides/x → 404 NOT_FOUND`, comme `client_error.dart` journalise un
/// appel en échec ; la forme du site, sans la flèche, est aussi lue.
final RegExp _httpEntry = RegExp(
  r'^([A-Z]{3,7}) (/\S*) (?:→ )?(\d{3}|[A-Za-z_]{1,40})( [A-Z][A-Z0-9_]{1,60})?$',
);

List<String> _segments(String path) => path
    .split(RegExp('[?#]'))
    .first
    .split('/')
    .where((String s) => s.isNotEmpty)
    .toList();

/// `/equipes/mon-club/sorties` devient `/equipes/…` : un slug peut nommer une
/// équipe privée.
String visitorRoute(String route) {
  final List<String> segments = _segments(route);
  if (segments.isEmpty) return '/';
  if (!_segment.hasMatch(segments.first)) return '/$_cut';
  return '/${segments.first}${segments.length > 1 ? '/$_cut' : ''}';
}

/// `/api/auth/…` en entier, qui ne tient que des mots fixes ; `/api/teams/…`
/// sinon.
String visitorApiPath(String path) {
  final List<String> all = _segments(path);
  final StringBuffer kept = StringBuffer();
  for (int i = 0; i < all.length; i++) {
    final String segment = all[i];
    final bool fixed = i == 0
        ? segment == 'api'
        : i == 1 || (i <= 4 && all[1] == 'auth');
    if (!fixed || !_segment.hasMatch(segment)) {
      kept.write('/$_cut');
      return kept.toString();
    }
    kept.write('/$segment');
  }
  return kept.isEmpty ? '/' : kept.toString();
}

/// `Android 15 (SDK 35)` devient `Android 15`, `iOS 18.1.2` `iOS 18`.
String? visitorOs(String? osVersion) {
  if (osVersion == null) return null;
  final RegExpMatch? m = _os.firstMatch(osVersion);
  if (m == null) return null;
  return '${m.group(1) == 'Android' ? 'Android' : 'iOS'} ${m.group(2)}';
}

/// La version, si elle en a la forme ; [kUnknownVersion] sinon. Le serveur
/// la montre sans jamais la croire : elle ne rouvre aucune issue.
String visitorAppVersion(String? version) =>
    version != null && _version.hasMatch(version) ? version : kUnknownVersion;

ClientContextDto visitorContext(ClientContextDto context) => ClientContextDto(
  platform: context.platform,
  appVersion: visitorAppVersion(context.appVersion),
  osVersion: visitorOs(context.osVersion),
  route: context.route == null ? null : visitorRoute(context.route!),
  locale: context.locale != null && _locale.hasMatch(context.locale!)
      ? context.locale
      : null,
);

/// Les appels d'API en échec seulement, chemins réduits : le reste du journal
/// porte des slugs d'équipe et du texte libre.
List<ClientLogEntryDto> visitorLogs(List<ClientLogEntryDto> entries) {
  final List<ClientLogEntryDto> kept = <ClientLogEntryDto>[];
  for (final ClientLogEntryDto entry in entries) {
    if (entry.source != 'http') continue;
    final RegExpMatch? m = _httpEntry.firstMatch(entry.message);
    if (m == null) continue;
    kept.add(
      entry.copyWith(
        message:
            '${m.group(1)} ${visitorApiPath(m.group(2)!)} ${m.group(3)}'
            '${m.group(4) ?? ''}',
      ),
    );
  }
  return kept.length > kVisitorMaxLogs
      ? kept.sublist(kept.length - kVisitorMaxLogs)
      : kept;
}

/// Un rapport d'erreur automatique, réduit pour partir sans session.
ErrorReportRequest visitorErrorReport(ErrorReportRequest request) =>
    ErrorReportRequest(
      context: visitorContext(request.context),
      error: request.error,
      logs: request.logs == null ? null : visitorLogs(request.logs!),
    );
