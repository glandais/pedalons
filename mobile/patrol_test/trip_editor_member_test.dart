import 'api/rides_home_trips_seed.dart';
import 'common.dart';

/// Web counterpart: `EditTripPage` redirects a plain member to the trip. In the app (ledger
/// `MOB-163`), a member reads the trip with no pencil, its `⋯` only reports — no « Gérer le
/// voyage » —, and the editor's links opened by hand show the organizers-only refusal rather than
/// a form that would end in a 403.
void main() {
  testApp('A plain member gets no pencil nor « Gérer le voyage » on a trip, and a refusal from the '
      "editor's links", ($, modules, apiClients) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Voyage refus owner');
    final member = await backend.newUser('Voyage refus membre');
    final team = await backend.newTeam(owner, 'Equipe voyage refus');
    final teamSlug = team['slug'] as String;
    await backend.addMember(teamSlug, member);
    final start = DateTime.now().add(const Duration(days: 7));
    final trip = await backend.newTrip(
      owner,
      teamSlug,
      'Voyage garde',
      dateTime: start,
      stages: [(name: 'Etape unique', at: start)],
    );
    final tripSlug = trip['slug'] as String;

    await openAppSignedIn($, member);
    await openLink($, Paths.tripNew(teamSlug));
    final createRefused = await modules.tripEditor.showsForbidden();

    await openLink($, Paths.trip(teamSlug, tripSlug));
    await modules.trip.waitUntilShown();
    final offersEdit = modules.tripEditor.offersEdit;

    await openLink($, Paths.tripEdit(teamSlug, tripSlug));
    final editRefused = await modules.tripEditor.showsForbidden();

    // Last, from the trip page again: its `⋯` opens the moderation menu, not « Gérer le voyage ».
    await openLink($, Paths.trip(teamSlug, tripSlug));
    await modules.trip.waitUntilShown();
    await modules.detailMenus.openTripMenu();
    await modules.moderation.waitUntilMenuIsShown();

    expect(createRefused, isTrue);
    expect(editRefused, isTrue);
    expect(offersEdit, isFalse);
    expect(modules.tripEditor.menuOffersManagement, isFalse);
    expect(modules.moderation.menuOffersReport, isTrue);
  });
}
