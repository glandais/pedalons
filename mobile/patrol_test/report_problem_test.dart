import 'package:pedalons/api/generated/export.dart';

import 'common.dart';

/// No web counterpart: « Signaler un problème » is the app's (`feedback_sheet.dart`).
///
/// From the profile, the sheet takes a bug or a suggestion of 10 to 5000 characters (trimmed) and
/// sends it with the technical context (`POST /api/feedback`). It closes only on the server's 204,
/// and the thanks are said once, on the screen it was opened from.
///
/// Without a session (docs/LEDGER_*.md ISSUE-11), from the login screen: the sheet says nobody
/// will be able to reply, sends a reduced context without a token, and the server takes it.
void main() {
  testApp(
    '« Signaler un problème » refuses a message too short, then sends a suggestion and says thanks',
    ($, modules, apiClients) async {
      final user = await apiClients.backend.newUser('Feedback sender');

      await openAppSignedIn($, user);
      await modules.navigation.goToProfile();
      await modules.profile.waitUntilShown();
      await modules.peripheral.openReportProblemFromProfile();
      await modules.peripheral.chooseFeedbackKind(FeedbackKind.suggestion);
      await modules.peripheral.typeFeedback('   court   ');
      final blankishEnabled = modules.peripheral.feedbackSendIsEnabled;
      await modules.peripheral.typeFeedback(
        'Suggestion e2e : pouvoir filtrer les sorties par distance.',
      );
      final validEnabled = modules.peripheral.feedbackSendIsEnabled;
      await modules.peripheral.sendFeedback();
      await modules.peripheral.waitUntilFeedbackIsSent();

      expect(blankishEnabled, isFalse);
      expect(validEnabled, isTrue);
    },
  );

  testApp(
    '« Signaler un problème » from the login screen, without a session, says nobody can reply and sends',
    ($, modules, apiClients) async {
      await openApp($);
      await modules.auth.waitUntilLoginPageIsVisible();
      await modules.peripheral.openReportProblemFromLogin();
      final noticeShown = modules.peripheral.feedbackVisitorNoticeIsShown;
      // Without a session, a bug with no error attached needs a message.
      final emptyEnabled = modules.peripheral.feedbackSendIsEnabled;
      await modules.peripheral.typeFeedback(
        'Bug e2e : impossible de me connecter, sans session.',
      );
      await modules.peripheral.sendFeedback();
      await modules.peripheral.waitUntilFeedbackIsSent();

      expect(noticeShown, isTrue);
      expect(emptyEnabled, isFalse);
    },
  );
}
