import 'capture.dart';

/// The app's captures of « Traiter un signalement » (`handle-report`): the two reported comments
/// the site's scenario made.
Future<void> handleReport(HelpCapture capture) async {
  final team = capture.club.team;
  final julien = await capture.signIn('julien');
  final Json queue = await capture.backend.get(
    julien,
    '/api/teams/$team/reports',
    query: {'status': 'OPEN'},
  );
  final items = (queue['items'] as List).cast<Json>();
  String item(bool hidden) {
    final found = items.where((i) => i['hidden'] == hidden);
    if (found.isEmpty) capture.missing('reported comment', 'handle-report');
    return '${found.first['targetType']}_${found.first['targetId']}';
  }

  final reported = item(false);
  final masked = item(true);
  await capture.open(julien, Paths.teamAdminReports(team));
  final reports = capture.modules.teamReports;
  await reports.waitUntilShown();
  await reports.waitUntilCardIsShown(reported);
  // From the tabs down: the first card is the hidden one, whole with its buttons.
  await capture.bringToStart(keys.teamReports.card(masked));
  await capture.shot(
    'handle-report-queue',
    highlight: [
      find.byKey(keys.teamReports.removeButton(masked)),
      find.byKey(keys.teamReports.dismissButton(masked)),
    ],
  );

  await capture.bringToTop(keys.teamReports.card(masked), above: 16);
  // One card, the one the picture speaks of.
  await capture.shot(
    'handle-report-hidden',
    region: [find.byKey(keys.teamReports.card(masked))],
    highlight: [find.byKey(keys.teamReports.cardHidden(masked))],
  );
}
