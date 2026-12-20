import 'capture.dart';

/// The app's captures of « Signaler ou bloquer » (`report-block`).
Future<void> reportBlock(HelpCapture capture) async {
  final $ = capture.$;
  final club = capture.club;
  final viewer = await capture.signIn('viewer');
  final comments = await capture.backend.get(
    viewer,
    '/api/teams/${club.team}/rides/${club.ride}/comments',
  );
  final comment = (comments['items'] as List).cast<Json>().firstWhere(
    (c) => (c['author'] as Json)['displayName'] == 'Thomas Girod',
  );
  final more = keys.comments.moreButton(comment['id'] as String);

  await capture.open(viewer, Paths.ride(club.team, club.ride));
  await capture.modules.ride.waitUntilShown();
  // The comment's header near the top, so that the sheet leaves it in sight.
  await capture.bringToTop(more, above: 100);
  await capture.$(more).tap();
  await capture.modules.moderation.waitUntilMenuIsShown();
  await capture.shot(
    'report-block-menu',
    highlight: [
      find.byKey(keys.moderation.reportAction),
      find.byKey(keys.moderation.blockAction),
    ],
  );

  await $(keys.moderation.reportAction).tap();
  await $(keys.moderation.reason(ReportReason.spam)).tap();
  await capture.shot(
    'report-block-form',
    highlight: [find.byKey(keys.moderation.sendReportButton)],
  );
}
