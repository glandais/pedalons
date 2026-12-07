import 'api/rides_home_trips_seed.dart';
import 'common.dart';

/// Web counterpart: `flow-notifications.e2e.ts` › « a ride announcement stops being unread once the
/// ride has started, opened or not » (docs/LEDGER_*.md NOTIF-15, NOTIF-17).
///
/// The backend offers no way to backdate a notification, and announces no ride already past: the
/// ride starts a little after now, the announcement is looked at while it is still due, then the
/// departure itself is waited for.
void main() {
  testApp(
    'A ride announcement never opened is no longer unread once the ride has started',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      final author = await backend.newUser('Expired author');
      final member = await backend.newUser('Expired member');
      final team = await backend.newTeam(author, 'Equipe echeance');
      final teamSlug = team['slug'] as String;
      await backend.addMember(teamSlug, member);

      // Long enough for the dispatcher (every 15 s) and the app's launch on a slow device.
      final ride = await backend.newRideAt(
        author,
        teamSlug,
        'Sortie imminente',
        DateTime.now().add(const Duration(seconds: 120)),
      );
      final rideName = ride['name'] as String;
      final departure = DateTime.parse(ride['dateTime'] as String);

      Future<Json?> announcement() => backend.notificationAbout(
        member,
        'RIDE_PUBLISHED',
        ride['slug'] as String,
      );

      final due = await eventually(
        announcement,
        until: (Json? n) => n != null,
        description: 'the RIDE_PUBLISHED notification',
      );
      final id = due!['id'] as String;
      expect(due['read'], isFalse);
      expect(due['expired'], isFalse);

      // Before the departure: unread, counted by the bell.
      await openAppSignedIn($, member);
      expect(await modules.notifications.waitForBellBadge(), '1');
      await modules.notifications.openInboxFromBell();
      await modules.notifications.waitUntilEntryIsShown(id);
      expect(modules.notifications.entryHasUnreadDot(id), isTrue);
      expect(modules.notifications.isEntryDimmed(id), isFalse);
      expect(
        DateTime.now().isBefore(departure),
        isTrue,
        reason: 'the first look must happen before the departure',
      );

      // Past the departure, the server no longer counts it, though nobody opened it.
      await eventually(
        () => backend.unreadCount(member),
        until: (int count) => count == 0,
        description: 'the unread count dropping once the ride has started',
        timeout:
            departure.difference(DateTime.now()) + const Duration(seconds: 30),
      );
      expect((await announcement())!['expired'], isTrue);

      // Nothing tells the app: the bell follows at its next poll (`kUnreadPollInterval`, a minute),
      // and the inbox reads its list again as it opens.
      await openLink($, Paths.home());
      await modules.notifications.waitUntilBellBadgeIsGone(
        timeout: const Duration(seconds: 75),
      );
      await modules.notifications.openInboxFromBell(hasUnread: false);
      await modules.notifications.waitUntilEntryIsShown(id);
      expect(modules.notifications.entryHasUnreadDot(id), isFalse);
      expect(modules.notifications.isEntryDimmed(id), isTrue);
      expect(modules.notifications.entryShows(id, rideName), isTrue);
      expect(modules.notifications.showsMarkAllRead, isFalse);

      await modules.notifications.showUnreadOnly();
      await modules.notifications.waitUntilUnreadEmptyStateIsShown();
      expect(modules.notifications.isEntryShown(id), isFalse);
    },
  );
}
