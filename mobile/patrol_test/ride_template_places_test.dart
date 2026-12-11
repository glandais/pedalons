import 'api/ride_editor_seed.dart';
import 'api/ride_templates_seed.dart';
import 'api/teams_content_seed.dart';
import 'common.dart';

/// Web counterpart: `default-places.e2e.ts` › a ride template's places. In the app (ledger
/// `API-233`): the template form picks a start and an end place, a ride started from the template
/// takes both, and taking one off the template erases it alone.
void main() {
  testApp('A ride takes the places of the template it starts from', (
    $,
    modules,
    apiClients,
  ) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Modele lieux owner');
    final organizer = await backend.newUser('Modele lieux orga');
    final team = await backend.newTeam(owner, 'Equipe modele lieux');
    final teamSlug = team['slug'] as String;
    await backend.addMember(teamSlug, organizer, role: 'ORGANIZER');
    final start = await backend.newPlace(owner, teamSlug, 'Parvis');
    final end = await backend.newPlace(owner, teamSlug, 'Brasserie');

    await openAppSignedIn($, organizer);
    await openLink($, Paths.rideTemplates(teamSlug));
    await modules.rideTemplates.showsEmpty();
    final name = unique('Modele aux lieux');
    await modules.rideTemplates.startNew();
    await modules.rideTemplates.enterName(name);
    await modules.rideEditor.pickPlace(start['id'] as String, start: true);
    await modules.rideEditor.waitUntilPlaceReads('Parvis', start: true);
    await modules.rideEditor.pickPlace(end['id'] as String, start: false);
    await modules.rideEditor.waitUntilPlaceReads('Brasserie', start: false);
    await modules.rideTemplates.save();
    await modules.rideTemplates.waitUntilListShown();

    final template = await eventually(
      () => backend.rideTemplateNamed(organizer, teamSlug, name),
      until: (Json? found) => found != null,
      description: 'the created template listed',
    );
    final templateSlug = template!['slug'] as String;
    expect((template['startPlace'] as Json)['id'], start['id']);
    expect((template['endPlace'] as Json)['id'], end['id']);

    // A ride from it starts and ends there.
    await modules.rideTemplates.createRideFromMenu(templateSlug);
    await modules.rideEditor.waitUntilNameReads(name);
    await modules.rideEditor.waitUntilPlaceReads('Parvis', start: true);
    await modules.rideEditor.waitUntilPlaceReads('Brasserie', start: false);
    await modules.rideEditor.save();
    await modules.rideEditor.waitUntilRideTitleIs(name);
    final rideSlug = await eventually(
      () => backend.rideSlugNamed(
        organizer,
        teamSlug,
        name,
        status: template['status'] as String,
      ),
      until: (String? slug) => slug != null,
      description: 'the created ride listed',
    );
    final ride = await backend.ride(organizer, teamSlug, rideSlug!);
    expect((ride['startPlace'] as Json)['id'], start['id']);
    expect((ride['endPlace'] as Json)['id'], end['id']);

    // The end taken off the template: erased, the start kept.
    await openLink($, Paths.rideTemplates(teamSlug));
    await modules.rideTemplates.waitUntilListShown();
    await modules.rideTemplates.editFromMenu(templateSlug);
    await modules.rideEditor.clearPlace(start: false);
    await modules.rideTemplates.save();
    final edited = await backend.rideTemplateOrNull(
      organizer,
      teamSlug,
      templateSlug,
    );
    expect((edited!['startPlace'] as Json)['id'], start['id']);
    expect(edited['endPlace'], isNull);
  });
}
