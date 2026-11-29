import 'api/rides_home_trips_seed.dart';
import 'api/routes_seed.dart';
import 'api/trip_editor_seed.dart';
import 'common.dart';

/// Web counterpart: `CreateTripPage` / `EditTripPage` and the trip page's menu. In the app since
/// ledger `MOB-162`: the trip editor, the pencil of the trip page and its « Gérer le voyage »
/// menu. What leaves the app is checked through the API — the PUT rewrites every field, so an edit
/// must keep each stage by its id, with its route.
///
/// Not covered here (ledger `MOB-163`): the rich text editor (a WebView), the photo library and
/// the document picker (native dialogs), the stages' places, the date and time pickers, moving a
/// stage — moving one does not swap the dates (an open defect of the ledger entry, not a
/// behaviour to pin).
void main() {
  testApp('An organizer creates a two-stage trip, finds the draft, publishes it, removes a stage, '
      'cancels the trip and deletes it', ($, modules, apiClients) async {
    final backend = apiClients.backend;
    final owner = await backend.newUser('Voyage owner');
    final organizer = await backend.newUser('Voyage orga');
    final team = await backend.newTeam(owner, 'Equipe voyage');
    final teamSlug = team['slug'] as String;
    await backend.addMember(teamSlug, organizer, role: 'ORGANIZER');
    final routeName = unique('Boucle voyage');
    final route = await backend.newRoute(owner, teamSlug, routeName);
    final routeSlug = route['slug'] as String;

    await openAppSignedIn($, organizer);
    await openLink($, Paths.tripNew(teamSlug));
    await modules.tripEditor.waitUntilShown();

    // Création : deux étapes, la première sur le parcours choisi, la seconde ajoutée.
    final name = unique('Voyage edite');
    await modules.tripEditor.enterName(name);
    await modules.tripEditor.enterStageName(0, 'Etape du lac');
    await modules.tripEditor.pickStageRoute(0, routeSlug);
    final stageRouteNamed = modules.tripEditor.stageRouteShows(0, routeName);
    await modules.tripEditor.addStage(1);
    await modules.tripEditor.enterStageName(1, 'Etape du col');
    await modules.tripEditor.save();
    await modules.tripEditor.waitUntilTripTitleIs(name);
    expect(stageRouteNamed, isTrue);

    final tripSlug = await eventually(
      () => backend.tripSlugNamed(organizer, teamSlug, name),
      until: (slug) => slug != null,
      description: 'the created draft listed',
      timeout: const Duration(seconds: 15),
    );
    final created = await backend.trip(organizer, teamSlug, tripSlug!);
    expect(created['status'], 'DRAFT');
    final stages = stagesOf(created);
    expect(stages.map((s) => s['name']), ['Etape du lac', 'Etape du col']);
    expect((stages[0]['route'] as Json?)?['slug'], routeSlug);
    expect(stages[1]['route'], isNull);
    // The added stage starts after the first (the next day, at the same wall time).
    expect(
      DateTime.parse(stages[1]['dateTime'] as String)
          .isAfter(DateTime.parse(stages[0]['dateTime'] as String)),
      isTrue,
    );
    final keptStageId = stages[0]['id'] as String;

    // Le brouillon se retrouve dans « À traiter » du tableau de bord de l'équipe.
    // The trip's page is pushed above the tab shell: back home first, or the team's dashboard
    // opens underneath it.
    await openLink($, Paths.home());
    await modules.home.waitUntilShown();
    await openLink($, Paths.team(teamSlug));
    expect(await modules.tripEditor.draftsToDoNames(name), isTrue);
    await openLink($, Paths.trip(teamSlug, tripSlug));
    await modules.tripEditor.waitUntilTripTitleIs(name);

    // Publier depuis « Gérer le voyage ».
    await modules.tripEditor.publish();
    await eventually(
      () => backend.trip(organizer, teamSlug, tripSlug),
      until: (trip) => trip['status'] == 'PUBLISHED',
      description: 'the trip published',
      timeout: const Duration(seconds: 15),
    );

    // Retirer la seconde étape, enregistrée : l'éditeur demande d'abord.
    expect(modules.tripEditor.offersEdit, isTrue);
    await modules.tripEditor.openEditor();
    await modules.tripEditor.removeSavedStage(1, lastIndex: 1);
    final secondStageLeft = modules.tripEditor.hasStage(1);
    await modules.tripEditor.save();
    await modules.tripEditor.waitUntilTripTitleIs(name);
    expect(secondStageLeft, isFalse);

    final edited = await eventually(
      () => backend.trip(organizer, teamSlug, tripSlug),
      until: (trip) => (trip['stages'] as List).length == 1,
      description: 'the trip down to one stage',
      timeout: const Duration(seconds: 15),
    );
    expect(edited['status'], 'PUBLISHED');
    final left = stagesOf(edited).single;
    expect(left['id'], keptStageId);
    expect(left['name'], 'Etape du lac');
    expect((left['route'] as Json?)?['slug'], routeSlug);

    // Annuler, après confirmation : le bandeau « Voyage annulé ».
    await modules.tripEditor.cancel();
    await eventually(
      () => backend.trip(organizer, teamSlug, tripSlug),
      until: (trip) => trip['status'] == 'CANCELLED',
      description: 'the trip cancelled',
      timeout: const Duration(seconds: 15),
    );

    // Supprimer, après confirmation : la fiche se ferme.
    await modules.tripEditor.delete();
    await eventually(
      () => backend.tripOrNull(organizer, teamSlug, tripSlug),
      until: (trip) => trip == null || trip['deleted'] == true,
      description: 'the trip deleted',
      timeout: const Duration(seconds: 15),
    );
  });
}
