import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/places/data/places_repository.dart';
import 'package:pedalons/features/places/presentation/widgets/place_notes_button.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// L'icône « i » des notes internes d'un lieu : rien sans droit de lecture
/// (et aucune requête), rien sans notes, rien sur un refus.
class _Repo implements PlacesRepository {
  _Repo(this.result);

  final Future<TeamPlaceDto> Function() result;
  final List<String> reads = <String>[];

  @override
  Future<TeamPlaceDto> get(String teamSlug, String placeId) {
    reads.add(placeId);
    return result();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

TeamPlaceDto _place(String? notes) => TeamPlaceDto(
  id: 'p1',
  name: 'Parking de la gare',
  startPlace: true,
  endPlace: true,
  notes: notes,
);

void main() {
  setUpAll(loadTestTranslations);
  setUp(() => setCurrentLocale('fr'));

  final k = keys.teamPlaces;

  Future<void> open(
    WidgetTester tester,
    _Repo repo, {
    bool enabled = true,
    String placeName = 'Parking de la gare',
  }) async {
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [placesRepositoryProvider.overrideWithValue(repo)],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: PlaceNotesButton(
              teamSlug: 'n-peloton',
              placeId: 'p1',
              placeName: placeName,
              kind: PdlPlaceKind.start,
              enabled: enabled,
            ),
          ),
        ),
      ),
    );
    for (int i = 0; i < 5; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  testWidgets('désactivé : rien, et aucune requête', (tester) async {
    final _Repo repo = _Repo(() async => _place('Code 1234'));
    await open(tester, repo, enabled: false);
    expect(find.byKey(k.notesButton(PdlPlaceKind.start, 'p1')), findsNothing);
    expect(repo.reads, isEmpty);
  });

  testWidgets('notes vides : rien', (tester) async {
    await open(tester, _Repo(() async => _place('  \n ')));
    expect(find.byKey(k.notesButton(PdlPlaceKind.start, 'p1')), findsNothing);
  });

  testWidgets('un refus (403) : rien', (tester) async {
    await open(
      tester,
      _Repo(
        () async => throw DioException(
          requestOptions: RequestOptions(path: '/places/p1'),
          type: DioExceptionType.badResponse,
          response: Response<Object?>(
            requestOptions: RequestOptions(path: '/places/p1'),
            statusCode: 403,
          ),
        ),
      ),
    );
    expect(find.byKey(k.notesButton(PdlPlaceKind.start, 'p1')), findsNothing);
  });

  testWidgets('avec des notes : le bouton ouvre la feuille', (tester) async {
    await open(
      tester,
      _Repo(() async => _place('Code 1234\nSonner deux fois')),
    );
    await tester.tap(find.byKey(k.notesButton(PdlPlaceKind.start, 'p1')));
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.byKey(k.notesSheet), findsOneWidget);
    expect(find.text('Notes internes · Parking de la gare'), findsOneWidget);
    expect(
      find.text(
        'Visibles seulement par les organisateurs et les admins de l\'équipe.',
      ),
      findsOneWidget,
    );
    expect(
      tester.widget<SelectableText>(find.byKey(k.notesText)).data,
      'Code 1234\nSonner deux fois',
    );
  });

  testWidgets('nom inconnu de l\'éditeur : celui du lieu lu fait foi', (
    tester,
  ) async {
    await open(tester, _Repo(() async => _place('Code 1234')), placeName: '');
    await tester.tap(find.byKey(k.notesButton(PdlPlaceKind.start, 'p1')));
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.text('Notes internes · Parking de la gare'), findsOneWidget);
  });
}
