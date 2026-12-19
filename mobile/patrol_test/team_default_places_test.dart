import 'api/ride_editor_seed.dart';
import 'api/teams_content_seed.dart';
import 'common.dart';

/// Web counterpart: `default-places.e2e.ts` › the team's default places. In the app (ledger
/// `API-234`): the settings pick the default start — whose position is proposed to the team — and
/// an end created from the picker; a ride made without a template takes both, one started from a
/// template that has none takes neither; once a default place is deleted, the next ride starts
/// without it. Declined, the proposal leaves the team where it is.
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

  testApp('A ride starts without the default place deleted since', (
    $,
    modules,
    apiClients,
  ) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Lieu supprime owner');
    final team = await backend.newTeam(owner, 'Equipe lieu supprime');
    final slug = team['slug'] as String;
    final endName = unique('Halle');
    final start = await backend.newPlace(owner, slug, unique('Gare'));
    final end = await backend.newPlace(owner, slug, endName);
    final startId = start['id'] as String;
    await backend.updateTeam(owner, team, {
      'defaultStartPlaceId': startId,
      'defaultEndPlaceId': end['id'],
    });

    // The app reads the team, then deletes its default start place from « Lieux » — a place no
    // ride uses; one that a ride does is detached from it (ledger `API-267`).
    await openAppSignedIn($, owner);
    await openLink($, Paths.team(slug));
    await modules.teams.waitUntilTeamIsShown();
    await modules.teamAdmin.openFromHeader();
    await modules.teamAdmin.openPlaces();
    await modules.teamPlaces.waitUntilShown();
    await modules.teamPlaces.delete(startId);

    // In the same session, a ride has the end alone, and the server takes it.
    final name = unique('Sortie apres suppression');
    await openLink($, Paths.rideNew(slug));
    await modules.rideEditor.waitUntilShown();
    await modules.rideEditor.enterName(name);
    await modules.rideEditor.waitUntilPlaceReads('Aucun', start: true);
    await modules.rideEditor.waitUntilPlaceReads(endName, start: false);
    await modules.rideEditor.save();
    await modules.rideEditor.waitUntilRideTitleIs(name);
    final rideSlug = await eventually(
      () => backend.rideSlugNamed(owner, slug, name),
      until: (String? found) => found != null,
      description: 'the ride made after the deletion listed',
    );
    final ride = await backend.ride(owner, slug, rideSlug!);
    expect(ride['startPlace'], isNull);
    expect((ride['endPlace'] as Json)['id'], end['id']);
  });

  testApp('The team stays where it is when the new start place is declined', (
    $,
    modules,
    apiClients,
  ) async {
    const chartres = [1.4875, 48.4469];
    final backend = apiClients.backend;
    final owner = await backend.newUser('Localisation owner');
    final team = await backend.newTeam(owner, 'Equipe localisation');
    final slug = team['slug'] as String;
    await backend.updateTeam(owner, team, {
      'geometry': {'type': 'Point', 'coordinates': chartres},
    });
    final here = await backend.newPlace(owner, slug, 'Ici', position: chartres);
    final elsewhere = await backend.newPlace(
      owner,
      slug,
      'Ailleurs',
      position: [2.3522, 48.8566],
    );

    await openAppSignedIn($, owner);
    await openLink($, Paths.teamSettings(slug));
    await modules.teamEditor.waitUntilShown();

    // Where the team already is: nothing to propose. Elsewhere: declined.
    await modules.teamEditor.openDefaultPlace(start: true);
    await modules.rideEditor.pickPlaceOption(here['id'] as String);
    expect(modules.teamEditor.proposesLocation, isFalse);
    await modules.teamEditor.openDefaultPlace(start: true);
    await modules.rideEditor.pickPlaceOption(elsewhere['id'] as String);
    await modules.teamEditor.declineUseLocation();
    await modules.teamEditor.save();
    await modules.teams.waitUntilTeamIsShown();

    final saved = await backend.team(owner, slug);
    expect((saved['defaultStartPlace'] as Json)['id'], elsewhere['id']);
    expect((saved['geometry'] as Json)['coordinates'], equals(chartres));
  });

  testApp('A team created without a position offers no meeting place', (
    $,
    modules,
    apiClients,
  ) async {
    // The meeting place (ledger `API-303`) is laid on the team's position, picked through the
    // geocoding provider, which a test does not drive: only the absence of the choice and of the
    // place is checked here. The unit and widget tests drive the choice and what is sent.
    final backend = apiClients.backend;
    final owner = await backend.newUser('Rdv sans position owner');
    final name = unique('Equipe sans rdv');

    await openAppSignedIn($, owner);
    await openLink($, Paths.teams());
    await modules.teams.waitUntilTeamsListIsShown();
    await modules.teamEditor.openFromTeamsBar();
    await modules.teamEditor.enterName(name);
    expect(modules.teamEditor.offersMeetingPlace, isFalse);
    await modules.teamEditor.save();
    await modules.teams.waitUntilTeamIsShown();

    final mine = await backend.myTeams(owner);
    final created = mine.firstWhere((t) => t['name'] == name);
    final saved = await backend.team(owner, created['slug'] as String);
    expect(saved['defaultStartPlace'], isNull);
    expect(saved['defaultEndPlace'], isNull);
  });
}
