import 'api/ride_editor_seed.dart';
import 'api/teams_content_seed.dart';
import 'common.dart';

/// Web counterpart: `default-places.e2e.ts` › the team's default places. In the app (ledger
/// `API-234`): the settings pick the default start — whose position is proposed to the team — and
/// an end created from the picker; a ride made without a template takes both, one started from a
/// template that has none takes neither.
void main() {
  testApp('A ride without a template takes the team’s default places', (
    $,
    modules,
    apiClients,
  ) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Lieux defaut owner');
    final team = await backend.newTeam(owner, 'Equipe lieux defaut');
    final slug = team['slug'] as String;
    final start = await backend.newPlace(
      owner,
      slug,
      'Parvis',
      position: [1.5, 48.5],
    );

    await openAppSignedIn($, owner);
    await openLink($, Paths.teamSettings(slug));
    await modules.teamEditor.waitUntilShown();

    // The start place has a position, the team none: taking it over is proposed.
    await modules.teamEditor.openDefaultPlace(start: true);
    await modules.rideEditor.pickPlaceOption(start['id'] as String);
    await modules.teamEditor.acceptUseLocation();
    expect(modules.teamEditor.defaultPlaceShows('Parvis', start: true), isTrue);

    // The end place does not exist yet: created from the picker, and picked.
    final endName = unique('Brasserie');
    await modules.teamEditor.openDefaultPlace(start: false);
    await modules.teamEditor.createPlaceFromPicker(endName);
    expect(modules.teamEditor.defaultPlaceShows(endName, start: false), isTrue);
    final end = await backend.placeNamed(owner, slug, endName);
    expect(end!['endPlace'], isTrue);

    await modules.teamEditor.save();
    await modules.teams.waitUntilTeamIsShown();
    final saved = await backend.team(owner, slug);
    expect((saved['defaultStartPlace'] as Json)['id'], start['id']);
    expect((saved['defaultEndPlace'] as Json)['id'], end['id']);
    expect((saved['geometry'] as Json)['coordinates'], equals([1.5, 48.5]));

    // A ride without a template starts and ends there.
    final rideName = unique('Sortie sans modele');
    await openLink($, Paths.rideNew(slug));
    await modules.rideEditor.waitUntilShown();
    await modules.rideEditor.enterName(rideName);
    await modules.rideEditor.waitUntilPlaceReads('Parvis', start: true);
    await modules.rideEditor.waitUntilPlaceReads(endName, start: false);
    await modules.rideEditor.save();
    await modules.rideEditor.waitUntilRideTitleIs(rideName);
    final rideSlug = await eventually(
      () => backend.rideSlugNamed(owner, slug, rideName),
      until: (String? found) => found != null,
      description: 'the ride without a template listed',
    );
    final ride = await backend.ride(owner, slug, rideSlug!);
    expect((ride['startPlace'] as Json)['id'], start['id']);
    expect((ride['endPlace'] as Json)['id'], end['id']);

    // From a template that has no place: none of the team's.
    final templateName = unique('Modele sans lieu');
    final template = await backend.post(
      owner,
      '/api/teams/$slug/ride-templates',
      {
        'name': templateName,
        'markdown': '',
        'visibility': 'TEAM',
        'status': 'DRAFT',
        'groups': [
          {'name': 'Groupe A'},
        ],
      },
    );
    await openLink($, Paths.rideTemplates(slug));
    await modules.rideTemplates.waitUntilListShown();
    await modules.rideTemplates.createRideFromMenu(template['slug'] as String);
    await modules.rideEditor.waitUntilNameReads(templateName);
    await modules.rideEditor.save();
    await modules.rideEditor.waitUntilRideTitleIs(templateName);
    final bareSlug = await eventually(
      () => backend.rideSlugNamed(owner, slug, templateName),
      until: (String? found) => found != null,
      description: 'the ride from the template listed',
    );
    final bare = await backend.ride(owner, slug, bareSlug!);
    expect(bare['startPlace'], isNull);
    expect(bare['endPlace'], isNull);
  });
}
