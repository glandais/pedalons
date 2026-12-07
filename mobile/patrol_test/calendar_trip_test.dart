import 'api/rides_home_trips_seed.dart';
import 'common.dart';

/// Web counterpart: `flow-trips.e2e.ts` › « a trip without stages is on the calendar, and leads to
/// its page » and the calendar part of the creation test — a trip is an event of its own, beside
/// its stages, and a trip with no stage is there too (docs/LEDGER_*.md API-18).
void main() {
  testApp(
    'The calendar shows a trip beside its stage, and a trip without stages, which opens its page',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final owner = await backend.newUser('Calendar trips');
      final team = await backend.newTeam(owner, 'Equipe voyages calendrier');
      final teamSlug = team['slug'] as String;
      final now = DateTime.now();
      final tomorrow = DateTime(now.year, now.month, now.day + 1, 9);
      final staged = await backend.newTrip(
        owner,
        teamSlug,
        'Voyage avec etape',
        dateTime: tomorrow,
        stages: [(name: unique('Etape unique'), at: tomorrow)],
      );
      final bare = await backend.newTrip(
        owner,
        teamSlug,
        'Voyage sans etape',
        dateTime: tomorrow,
        stages: [],
      );
      final stageSlug =
          (staged['stages'] as List).cast<Json>().single['slug'] as String;
      final bareSlug = bare['slug'] as String;

      await openAppSignedIn($, owner);
      await modules.calendar.goToCalendar();
      await modules.calendar.showMonthOf(tomorrow);
      await modules.calendar.waitUntilEventIsShown(staged['slug'] as String);
      await modules.calendar.waitUntilEventIsShown(stageSlug);
      await modules.calendar.waitUntilEventIsShown(bareSlug);

      await modules.calendar.openEvent(bareSlug);
      await modules.trip.waitUntilShown();
    },
  );
}
