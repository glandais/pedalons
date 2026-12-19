import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/gpxtools/data/gpx_preview_repository.dart';
import 'package:pedalons/features/gpxtools/presentation/widgets/gpx_preview_save_as_route_sheet.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import '../routes/route_fixtures.dart';

/// docs/LEDGER_*.md MOB-196 (BILL-10): « Enregistrer comme parcours » of a
/// drawn track counts in the team's quota — a 403 `PLANNER_QUOTA_REACHED`
/// opens the quota sheet and leaves the save sheet open; another 403 is a
/// message in the sheet.

GpxPreviewDto _preview() => const GpxPreviewDto(
  id: 'p1',
  name: 'Boucle du dimanche',
  distance: 30000,
  elevationGain: 420,
  elevationLoss: 410,
  hilliness: 14,
  elevationState: 'HD',
  owned: true,
  createdAt: '2026-11-20T08:00:00Z',
  gpxUrl: '/api/gpx-previews/p1/gpx',
  fitUrl: '/api/gpx-previews/p1/fit',
  drawn: true,
  tracks: <TrackDto>[],
  waypoints: <WaypointDto>[],
);

DioException _forbidden(Map<String, dynamic> data) {
  final RequestOptions options = RequestOptions(
    path: '/api/gpx-previews/p1/route',
  );
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response<dynamic>(
      requestOptions: options,
      statusCode: 403,
      data: data,
    ),
  );
}

class _FakeRepository implements GpxPreviewRepository {
  _FakeRepository(this.failWith);

  final Object failWith;
  final List<String> teams = <String>[];

  @override
  Future<RouteDto> createRoute(
    String previewId, {
    required String teamSlug,
    required RouteRequest request,
  }) async {
    teams.add(teamSlug);
    throw failWith;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  Future<_FakeRepository> openAndSave(
    WidgetTester tester,
    Object failWith,
  ) async {
    tester.view.physicalSize = const Size(402 * 3, 900 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final _FakeRepository repository = _FakeRepository(failWith);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          gpxPreviewRepositoryProvider.overrideWithValue(repository),
          myTeamsProvider.overrideWith(
            (Ref ref) async => <TeamDetailDto>[
              fixtureRouteTeam(role: 'ORGANIZER'),
            ],
          ),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: Builder(
              builder: (BuildContext context) => TextButton(
                onPressed: () =>
                    showGpxPreviewSaveAsRouteSheet(context, _preview()),
                child: const Text('open'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.gpxTools.saveAsRouteTeam('n-peloton')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.gpxTools.saveAsRouteSubmit));
    await tester.pumpAndSettle();
    return repository;
  }

  // Ledger `MOB-257`: « Mes équipes » is read again on its own.
  testWidgets('a failed re-read of my teams keeps the teams already read', (
    WidgetTester tester,
  ) async {
    bool fail = false;
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          myTeamsProvider.overrideWith((Ref ref) async {
            if (fail) throw StateError('offline');
            return <TeamDetailDto>[fixtureRouteTeam(role: 'ORGANIZER')];
          }),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: Builder(
              builder: (BuildContext context) => TextButton(
                onPressed: () =>
                    showGpxPreviewSaveAsRouteSheet(context, _preview()),
                child: const Text('open'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    final Finder row = find.byKey(keys.gpxTools.saveAsRouteTeam('n-peloton'));
    expect(row, findsOneWidget);

    fail = true;
    final ProviderContainer container = ProviderScope.containerOf(
      tester.element(row),
    );
    container.invalidate(myTeamsProvider);
    await tester.pumpAndSettle();
    expect(container.read(myTeamsProvider).hasError, isTrue);
    expect(row, findsOneWidget);
  });

  testWidgets('403 PLANNER_QUOTA_REACHED (TEAM): the quota sheet, then the '
      'save sheet still open', (WidgetTester tester) async {
    final _FakeRepository repository = await openAndSave(
      tester,
      _forbidden(<String, dynamic>{
        'code': 'PLANNER_QUOTA_REACHED',
        'errorDetails': <String, dynamic>{
          'type': 'PLANNER_QUOTA_REACHED',
          'scope': 'TEAM',
          'limit': 20,
          'current': 20,
          'resetsOn': '2026-12-01',
          'teamName': 'N-Peloton',
        },
      }),
    );

    expect(repository.teams, <String>['n-peloton']);
    expect(find.byKey(keys.routeEditor.quotaSheet), findsOneWidget);
    expect(
      find.textContaining('N-Peloton est en offre Essentielle, qui permet 20'),
      findsOneWidget,
    );

    await tester.tap(find.byKey(keys.routeEditor.quotaClose));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.routeEditor.quotaSheet), findsNothing);
    // The save sheet stays, its button usable again for another team.
    expect(find.byKey(keys.gpxTools.saveAsRouteSheet), findsOneWidget);
    expect(find.byKey(keys.gpxTools.saveAsRouteSubmit), findsOneWidget);
  });

  testWidgets('403 ROUTE_PLANNER_DISABLED: the team-closed message in the '
      'sheet, no quota sheet', (WidgetTester tester) async {
    await openAndSave(
      tester,
      _forbidden(<String, dynamic>{
        'code': 'ROUTE_PLANNER_DISABLED',
        'message': 'Route planner disabled',
      }),
    );

    expect(find.byKey(keys.routeEditor.quotaSheet), findsNothing);
    expect(find.byKey(keys.gpxTools.saveAsRouteSheet), findsOneWidget);
    expect(
      find.text(
        "Cette équipe n'a pas activé le tracé d'itinéraire : un tracé "
        'dessiné ne peut pas y être enregistré.',
      ),
      findsOneWidget,
    );
  });
}
