import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/places/data/places_repository.dart';
import 'package:pedalons/features/rides/data/ride_editor_repository.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/place_picker.dart';
import 'package:pedalons/features/rides/presentation/widgets/editor/ride_group_editor.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// Le sélecteur de lieu de l'équipe, commun aux éditeurs de sortie, de modèle
/// et de voyage : la liste est là dès l'ouverture, la recherche part au
/// serveur, avec le filtre départ/arrivée.
class _Repo implements RideEditorRepository {
  final List<({String? search, bool start})> calls =
      <({String? search, bool start})>[];

  static const List<TeamPlaceDto> _all = <TeamPlaceDto>[
    TeamPlaceDto(
      id: 'p1',
      name: 'Café du port',
      startPlace: true,
      endPlace: true,
    ),
    TeamPlaceDto(id: 'p2', name: 'Gare', startPlace: true, endPlace: false),
  ];

  @override
  Future<PlaceListResponse> searchPlaces(
    String teamSlug, {
    required bool start,
    String? search,
    int page = 0,
  }) async {
    calls.add((search: search, start: start));
    final List<TeamPlaceDto> places = _all
        .where(
          (TeamPlaceDto p) =>
              search == null ||
              p.name.toLowerCase().contains(search.toLowerCase()),
        )
        .toList();
    return PlaceListResponse(
      places: places,
      total: places.length,
      page: page,
      size: 20,
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Places implements PlacesRepository {
  final List<PlaceRequest> created = <PlaceRequest>[];

  @override
  Future<TeamPlaceDto> create(String teamSlug, PlaceRequest request) async {
    created.add(request);
    return TeamPlaceDto(
      id: 'new',
      name: request.name,
      startPlace: request.startPlace,
      endPlace: request.endPlace,
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  setUpAll(loadTestTranslations);

  late List<PlaceDetailDto?> picks;

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> open(
    WidgetTester tester,
    _Repo repo, {
    bool start = true,
  }) async {
    picks = <PlaceDetailDto?>[];
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Scaffold(
          body: Builder(
            builder: (BuildContext context) => TextButton(
              onPressed: () async => picks.add(
                await showTeamPlacePicker(
                  context,
                  repo: repo,
                  teamSlug: 'n-peloton',
                  start: start,
                ),
              ),
              child: const Text('choisir'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('choisir'));
    await settle(tester);
  }

  testWidgets("liste les lieux de l'équipe dès l'ouverture, sans saisie", (
    WidgetTester tester,
  ) async {
    final _Repo repo = _Repo();
    await open(tester, repo);

    expect(find.text('Lieu de départ'), findsOneWidget);
    expect(find.byKey(keys.rideEditor.pickerOption('p1')), findsOneWidget);
    expect(find.byKey(keys.rideEditor.pickerOption('p2')), findsOneWidget);
    expect(repo.calls.single, (search: null, start: true));
  });

  testWidgets('cherche au serveur et rend le lieu choisi', (
    WidgetTester tester,
  ) async {
    final _Repo repo = _Repo();
    await open(tester, repo, start: false);

    await tester.enterText(find.byKey(keys.rideEditor.pickerSearch), 'gare');
    await settle(tester);
    expect(repo.calls.last, (search: 'gare', start: false));
    expect(find.byKey(keys.rideEditor.pickerOption('p1')), findsNothing);

    await tester.tap(find.byKey(keys.rideEditor.pickerOption('p2')));
    await settle(tester);
    expect(picks.single?.id, 'p2');
  });

  for (final bool start in <bool>[true, false]) {
    testWidgets(
      'crée un lieu depuis le sélecteur ${start ? 'de départ' : "d'arrivée"} '
      'et le rend',
      (WidgetTester tester) async {
        final _Places places = _Places();
        picks = <PlaceDetailDto?>[];
        await tester.pumpWidget(
          ProviderScope(
            overrides: [placesRepositoryProvider.overrideWithValue(places)],
            child: MaterialApp(
              theme: PedalonsTheme.build(Brightness.light),
              home: Scaffold(
                body: Builder(
                  builder: (BuildContext context) => TextButton(
                    onPressed: () async => picks.add(
                      await showTeamPlacePicker(
                        context,
                        repo: _Repo(),
                        teamSlug: 'n-peloton',
                        start: start,
                      ),
                    ),
                    child: const Text('choisir'),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.text('choisir'));
        await settle(tester);

        await tester.tap(find.byKey(keys.rideEditor.createPlaceButton));
        await settle(tester);
        await tester.enterText(find.byKey(keys.teamPlaces.formName), 'Mairie');
        await tester.pump();
        await tester.tap(find.byKey(keys.teamPlaces.formSubmit));
        await settle(tester);

        expect(places.created.single.name, 'Mairie');
        // L'usage du sélecteur est coché ; l'autre garde le défaut du
        // formulaire.
        expect(
          start
              ? places.created.single.startPlace
              : places.created.single.endPlace,
          isTrue,
        );
        expect(picks.single?.id, 'new');
      },
    );
  }

  testWidgets('la ligne dit « Aucun » sans lieu, et la croix le retire', (
    WidgetTester tester,
  ) async {
    int cleared = 0;
    Future<void> row(String? id) => tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Scaffold(
          body: EditorPlaceRow(
            start: false,
            placeId: id,
            placeName: id == null ? null : 'Gare',
            onTap: () {},
            onCleared: () => cleared++,
          ),
        ),
      ),
    );

    await row(null);
    expect(find.text("Lieu d'arrivée"), findsOneWidget);
    expect(find.byType(EditorClearButton), findsNothing);

    await row('p2');
    expect(find.text('Gare'), findsOneWidget);
    await tester.tap(find.byType(EditorClearButton));
    expect(cleared, 1);
  });

  testWidgets('EditorPlaceRow : « i » des notes à côté de la croix', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [placesRepositoryProvider.overrideWithValue(_NotesRepo())],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: EditorPlaceRow(
              teamSlug: 'n-peloton',
              start: true,
              placeId: 'p1',
              placeName: 'Café du port',
              onTap: () {},
              onCleared: () {},
            ),
          ),
        ),
      ),
    );
    await settle(tester);
    expect(
      find.byKey(keys.teamPlaces.notesButton(PdlPlaceKind.start, 'p1')),
      findsOneWidget,
    );
    expect(find.byType(EditorClearButton), findsOneWidget);
  });
}

class _NotesRepo implements PlacesRepository {
  @override
  Future<TeamPlaceDto> get(String teamSlug, String placeId) async =>
      const TeamPlaceDto(
        id: 'p1',
        name: 'Café du port',
        startPlace: true,
        endPlace: true,
        notes: 'Code 1234',
      );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
