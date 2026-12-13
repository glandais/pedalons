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
  await capture.bringToTop(keys.teamReports.card(reported), above: 16);
  await capture.shot(
    'handle-report-queue',
    highlight: [
      find.byKey(keys.teamReports.removeButton(reported)),
      find.byKey(keys.teamReports.dismissButton(reported)),
    ],
  );

  await capture.bringToTop(keys.teamReports.card(masked), above: 16);
  await capture.shot(
    'handle-report-hidden',
    highlight: [find.byKey(keys.teamReports.cardHidden(masked))],
  );
}
