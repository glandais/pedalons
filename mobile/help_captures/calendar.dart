import 'package:flutter/widgets.dart' show ValueKey;

import 'capture.dart';

/// The app's captures of « Suivre le calendrier » (`calendar`): the administrator, in both clubs,
/// so that the scope offers « Toutes mes équipes »; `answers.ts` leaves out the other one's rides.
Future<void> calendar(HelpCapture capture) async {
  final julien = await capture.signIn('julien');
  await capture.open(julien, Paths.calendar());
  final calendar = capture.modules.calendar;
  // The demo clubs' rides are in June.
  await calendar.showMonthOf(DateTime(2027, 6));
  // The agenda builds what is in sight only: its first card says the month is in.
  await capture
      .$(
        find.byWidgetPredicate(
          (w) =>
              w.key is ValueKey<String> &&
              (w.key! as ValueKey<String>).value.startsWith(
                'calendar_agendaCard_',
              ),
        ),
      )
      .first
      .waitUntilExists(timeout: const Duration(seconds: 20));
  await capture.bringToTop(keys.calendar.scopeChip, above: 64);
  await capture.shot(
    'calendar-month',
    highlight: [find.byKey(keys.calendar.scopeChip)],
  );

  // The subscription card ends the page under the tab bar: the site's picture stands for both.
}
