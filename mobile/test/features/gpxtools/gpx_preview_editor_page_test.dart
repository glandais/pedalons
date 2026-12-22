import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/gpxtools/data/gpx_preview_repository.dart';
import 'package:pedalons/features/gpxtools/presentation/pages/gpx_preview_editor_page.dart';
import 'package:pedalons/features/routes/data/gpx_file_source.dart';
import 'package:pedalons/features/routes/data/planner_web_view.dart';
import 'package:pedalons/features/routes/domain/gpx_check.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/link_over_form.dart';
import '../../support/localization.dart';
import '../routes/route_fixtures.dart';

/// docs/LEDGER_*.md MOB-178 : l'éditeur d'un aperçu — ce qui part à la
/// modification (le nom, le départ changé et lui seul), le refus à qui n'a
/// pas déposé l'aperçu, la création depuis un fichier puis son renommage.

ConfigDto _config({bool planner = false}) => ConfigDto(
  webAuthnRpId: 'localhost',
  appName: 'Pédalons',
  singleTeam: false,
  enableGpxPlanner: planner,
  mapStyles: const <MapStyleDto>[],
  tileServerBaseUrl: 'https://tiles.test',
  defaultCenter: const MapCenterDto(lat: 46.6, lon: 2.5, zoom: 5),
  gpsAutoSyncEnabled: false,
);

UserDto _user(PlannerQuotaDto quota) => UserDto(
  plannerQuota: quota,
  id: 'u-me',
  email: 'moi@example.org',
  displayName: 'Moi',
  contactableByMembers: true,
  emailVerified: true,
  connectedServices: const <GpsServiceConnectionDto>[],
);

class _NoAuth implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Une session dont le quota personnel des outils GPX vaut [quota].
class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(Ref ref, PlannerQuotaDto quota)
    : super(_NoAuth(), _NoStorage(), ref) {
    state = AuthState(
      isInitialized: true,
      accessToken: 'token',
      user: _user(quota),
    );
  }
}

/// `GET /api/users/me` : la personne telle que le serveur la relit.
class _FakeUsersClient implements UsersClient {
  _FakeUsersClient(this.quota);

  PlannerQuotaDto quota;
  int getMeCalls = 0;

  /// Si posé, `getMe` attend qu'il soit complété.
  Completer<void>? gate;

  @override
  Future<UserDto> getMe() async {
    getMeCalls++;
    await gate?.future;
    return _user(quota);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

GpxPreviewDto _preview({
  bool owned = true,
  String? departureTime = '2026-11-28T08:30:00Z',
  double? averageSpeed = 24,
}) => GpxPreviewDto(
  id: 'p1',
  name: 'Boucle du dimanche',
  distance: 30000,
  elevationGain: 420,
  elevationLoss: 410,
  hilliness: 14,
  elevationState: 'HD',
  owned: owned,
  createdAt: '2026-11-20T08:00:00Z',
  gpxUrl: '/api/gpx-previews/p1/gpx',
  fitUrl: '/api/gpx-previews/p1/fit',
  drawn: false,
  tracks: const <TrackDto>[],
  waypoints: const <WaypointDto>[],
  departureTime: departureTime,
  departureTimezone: departureTime == null ? null : 'Europe/Paris',
  averageSpeed: averageSpeed,
);

class _FakeRepository implements GpxPreviewRepository {
  _FakeRepository(this.preview);

  final GpxPreviewDto preview;
  final List<(String, GpxPreviewUpdateRequest, String?)> updates =
      <(String, GpxPreviewUpdateRequest, String?)>[];
  final List<(String, String?, double?)> uploads =
      <(String, String?, double?)>[];
  final List<GpxPreviewFromPointsRequest> fromPoints =
      <GpxPreviewFromPointsRequest>[];

  /// The error every save answers with, when set.
  Object? failWith;

  @override
  Future<GpxPreviewDto> get(String previewId) async => preview;

  @override
  Future<GpxPreviewDto> update(
    String previewId,
    GpxPreviewUpdateRequest request, {
    GpxFile? gpx,
  }) async {
    updates.add((previewId, request, gpx?.name));
    return preview.copyWith(name: request.name);
  }

  @override
  Future<GpxPreviewDto> createFromFile(
    GpxFile file, {
    String? departure,
    double? averageSpeed,
  }) async {
    uploads.add((file.name, departure, averageSpeed));
    return preview.copyWith(id: 'new1', name: 'boucle');
  }

  @override
  Future<GpxPreviewDto> createFromPoints(
    GpxPreviewFromPointsRequest request,
  ) async {
    fromPoints.add(request);
    final Object? error = failWith;
    if (error != null) throw error;
    return preview.copyWith(id: 'new1', name: request.name);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// The planner page of a widget test: **never a WebView**. It records what
/// the app sends ([calls]) and plays the page's messages ([emit]) — the same
/// fake as `route_editor_page_test.dart`, so a drawn track can come back from
/// the planner bridge.
class _FakePlannerWeb implements PlannerWebView {
  late void Function(String raw) _onMessage;
  final List<String> calls = <String>[];

  PlannerWebView create({
    required void Function(String raw) onMessage,
    required VoidCallback onStopped,
  }) {
    _onMessage = onMessage;
    return this;
  }

  void emit(Map<String, dynamic> message) => _onMessage(jsonEncode(message));

  @override
  Future<void> call(String method, Object? argument) async {
    jsonEncode(argument);
    calls.add(method);
  }

  @override
  void setBackgroundColor(Color color) {}

  @override
  Widget build(BuildContext context) => const SizedBox.expand();

  @override
  Future<void> reload() async {}

  @override
  void dispose() {}
}

/// The `done` message of a planner that drew two points.
Map<String, dynamic> _done() => <String, dynamic>{
  'type': 'done',
  'payload': <String, dynamic>{'plannerState': fixturePlannerStateJson},
  'stats': <String, dynamic>{
    'distance': 18000,
    'ascend': 240,
    'pointCount': 2,
    // (45, 5) then (45.01, 5.01), precision 6, latitude first.
    'line': '_sqytA_sdpH_pR_pR',
  },
  'dirty': true,
};

class _Picker implements GpxFilePicker {
  _Picker(this.file);
  final GpxFile? file;
  @override
  Future<GpxFile?> pick() async => file;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late Directory dir;
  setUp(() => dir = Directory.systemTemp.createTempSync('gpxeditor'));
  tearDown(() => dir.deleteSync(recursive: true));

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<_FakeRepository> open(
    WidgetTester tester, {
    String? previewId = 'p1',
    GpxPreviewDto? preview,
    GpxFile? file,
    bool planner = false,
    PlannerQuotaDto? quota,
    _FakeUsersClient? users,
    _FakePlannerWeb? web,
    _FakeRepository? repository,
  }) async {
    tester.view.physicalSize = const Size(402 * 3, 2400 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    repository ??= _FakeRepository(preview ?? _preview());
    final GoRouter router = GoRouter(
      initialLocation: '/e',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (_, _) => const Text('fiche'),
          routes: <RouteBase>[
            GoRoute(
              path: 'e',
              builder: (_, _) => GpxPreviewEditorPage(previewId: previewId),
            ),
            GoRoute(
              path: 'outils-gpx/:id',
              builder: (_, GoRouterState s) =>
                  Text('fiche ${s.pathParameters['id']}'),
            ),
          ],
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          gpxPreviewRepositoryProvider.overrideWithValue(repository),
          appConfigProvider.overrideWith(
            (Ref ref) async => _config(planner: planner),
          ),
          if (quota != null)
            authProvider.overrideWith(
              (Ref ref) => _StubAuthNotifier(ref, quota),
            ),
          if (users != null) ...[
            usersClientProvider.overrideWithValue(users),
            accessTokenHolderProvider.overrideWith((Ref ref) => 'token'),
          ],
          gpxFilePickerProvider.overrideWith((Ref ref) => _Picker(file)),
          if (web != null)
            plannerWebViewFactoryProvider.overrideWithValue(web.create),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await settle(tester);
    return repository;
  }

  testWidgets('renommer seulement : le nom part, ni tracé ni départ', (
    WidgetTester tester,
  ) async {
    final _FakeRepository repo = await open(tester);
    expect(find.text('Boucle du dimanche'), findsWidgets);

    await tester.enterText(
      find.byKey(keys.gpxTools.editorName),
      'Boucle du lundi',
    );
    await tester.tap(find.byKey(keys.gpxTools.editorSave));
    await settle(tester);

    expect(repo.updates, hasLength(1));
    final (String id, GpxPreviewUpdateRequest request, String? gpx) =
        repo.updates.single;
    expect(id, 'p1');
    expect(gpx, isNull);
    expect(request.name, 'Boucle du lundi');
    expect(request.points, isNull);
    expect(request.plannerState, isNull);
    expect(request.departure, isNull);
    expect(request.clearDeparture, isNull);
    expect(request.averageSpeed, isNull);
    expect(request.clearAverageSpeed, isNull);
    expect(find.text('fiche'), findsOneWidget);
  });

  testWidgets('retirer la date : clearDeparture, la vitesse reste', (
    WidgetTester tester,
  ) async {
    final _FakeRepository repo = await open(tester);
    await tester.tap(find.byKey(keys.gpxTools.editorClearDeparture));
    await settle(tester);
    await tester.tap(find.byKey(keys.gpxTools.editorSave));
    await settle(tester);

    final GpxPreviewUpdateRequest request = repo.updates.single.$2;
    expect(request.clearDeparture, isTrue);
    expect(request.departure, isNull);
    expect(request.averageSpeed, isNull);
    expect(request.clearAverageSpeed, isNull);
  });

  testWidgets('une vitesse hors des bornes ne part pas', (
    WidgetTester tester,
  ) async {
    final _FakeRepository repo = await open(tester);
    await tester.enterText(find.byKey(keys.gpxTools.editorSpeed), '5');
    await tester.tap(find.byKey(keys.gpxTools.editorSave));
    await settle(tester);

    expect(repo.updates, isEmpty);
    expect(find.text('Saisissez une vitesse entre 10 et 60.'), findsOneWidget);
  });

  testWidgets('qui n’a pas déposé l’aperçu ne le modifie pas', (
    WidgetTester tester,
  ) async {
    await open(tester, preview: _preview(owned: false));
    expect(
      find.text('Seule la personne qui a déposé ce fichier peut le modifier.'),
      findsOneWidget,
    );
    expect(find.byKey(keys.gpxTools.editorSave), findsNothing);
  });

  testWidgets('créer sans tracé : le mot, rien ne part', (
    WidgetTester tester,
  ) async {
    final _FakeRepository repo = await open(tester, previewId: null);
    await tester.enterText(find.byKey(keys.gpxTools.editorName), 'Ma boucle');
    await tester.tap(find.byKey(keys.gpxTools.editorSave));
    await settle(tester);

    expect(repo.uploads, isEmpty);
    expect(find.text('Tracez au moins deux points sur la carte.'), findsOne);
  });

  testWidgets('créer depuis un fichier : l’envoi, puis le nom saisi, puis la '
      'fiche', (WidgetTester tester) async {
    final File f = File('${dir.path}/boucle.gpx')
      ..writeAsStringSync('<gpx version="1.1"></gpx>');
    final _FakeRepository repo = await open(
      tester,
      previewId: null,
      preview: _preview(departureTime: null, averageSpeed: null),
      file: GpxFile(path: f.path, name: 'boucle.gpx', size: f.lengthSync()),
    );
    await tester.runAsync(() async {
      await tester.tap(find.byKey(keys.routeEditor.trackChangeButton));
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await settle(tester);
    await tester.enterText(find.byKey(keys.gpxTools.editorName), 'Ma boucle');
    await tester.tap(find.byKey(keys.gpxTools.editorSave));
    await settle(tester);

    expect(repo.uploads, <(String, String?, double?)>[
      ('boucle.gpx', null, null),
    ]);
    expect(repo.updates.single.$1, 'new1');
    expect(repo.updates.single.$2.name, 'Ma boucle');
    expect(find.text('fiche new1'), findsOneWidget);
  });

  // docs/LEDGER_*.md MOB-195 / MOB-196 : le quota personnel (BILL-10) ferme le
  // tracé, et se relit à l'ouverture et au retour au premier plan.
  group('quota personnel', () {
    const PlannerQuotaDto spent = PlannerQuotaDto(
      used: 10,
      limit: 10,
      resetsOn: '2026-12-01',
    );
    const PlannerQuotaDto freed = PlannerQuotaDto(
      used: 0,
      limit: 10,
      resetsOn: '2027-01-01',
    );

    testWidgets('quota épuisé : « Tracer » fermé, sa raison dite', (
      WidgetTester tester,
    ) async {
      await open(tester, previewId: null, planner: true, quota: spent);
      expect(find.byKey(keys.routeEditor.quotaMessage), findsOneWidget);
      expect(
        tester
            .widget<PdlButton>(find.byKey(keys.routeEditor.drawButton))
            .enabled,
        isFalse,
      );
    });

    testWidgets('quota libéré : relu à l\'ouverture, puis au retour', (
      WidgetTester tester,
    ) async {
      final _FakeUsersClient users = _FakeUsersClient(spent);
      await open(
        tester,
        previewId: null,
        planner: true,
        quota: spent,
        users: users,
      );
      // Relu à l'ouverture : le serveur dit encore « épuisé ».
      expect(users.getMeCalls, 1);
      expect(find.byKey(keys.routeEditor.quotaMessage), findsOneWidget);

      users.quota = freed;
      for (final AppLifecycleState state in <AppLifecycleState>[
        AppLifecycleState.inactive,
        AppLifecycleState.hidden,
        AppLifecycleState.paused,
        AppLifecycleState.hidden,
        AppLifecycleState.inactive,
        AppLifecycleState.resumed,
      ]) {
        tester.binding.handleAppLifecycleStateChanged(state);
      }
      await settle(tester);

      expect(users.getMeCalls, 2);
      expect(find.byKey(keys.routeEditor.quotaMessage), findsNothing);
      expect(
        tester
            .widget<PdlButton>(find.byKey(keys.routeEditor.drawButton))
            .enabled,
        isTrue,
      );
    });

    testWidgets('refus PERSONAL à l\'enregistrement d\'un tracé dessiné : la '
        'feuille du quota personnel, le tracé gardé', (
      WidgetTester tester,
    ) async {
      const PlannerQuotaDto remaining = PlannerQuotaDto(
        used: 9,
        limit: 10,
        resetsOn: '2026-12-01',
      );
      final _FakeUsersClient users = _FakeUsersClient(remaining);
      final _FakePlannerWeb web = _FakePlannerWeb();
      final _FakeRepository repo = _FakeRepository(_preview());
      final RequestOptions options = RequestOptions(
        path: '/api/gpx-previews/from-points',
      );
      repo.failWith = DioException(
        requestOptions: options,
        response: Response<dynamic>(
          requestOptions: options,
          statusCode: 403,
          data: <String, dynamic>{
            'code': 'PLANNER_QUOTA_REACHED',
            'errorDetails': <String, dynamic>{
              'type': 'PLANNER_QUOTA_REACHED',
              'scope': 'PERSONAL',
              'limit': 10,
              'current': 10,
              'resetsOn': '2026-12-01',
            },
          },
        ),
      );
      await open(
        tester,
        previewId: null,
        planner: true,
        quota: remaining,
        users: users,
        web: web,
        repository: repo,
      );

      await tester.tap(find.byKey(keys.routeEditor.drawButton));
      await settle(tester);
      web.emit(<String, dynamic>{'type': 'ready'});
      await settle(tester);
      expect(web.calls, contains('load'));
      web.emit(_done());
      await settle(tester);
      expect(find.byKey(keys.routeEditor.plannerPreview), findsOneWidget);

      await tester.enterText(find.byKey(keys.gpxTools.editorName), 'Ma boucle');
      final int readsBefore = users.getMeCalls;
      await tester.tap(find.byKey(keys.gpxTools.editorSave));
      await settle(tester);

      // The drawn track went out as points, and was refused.
      expect(repo.fromPoints, hasLength(1));
      expect(repo.fromPoints.single.name, 'Ma boucle');
      expect(repo.fromPoints.single.plannerState, isNotNull);
      // The person is read again, then the personal sheet opens.
      expect(users.getMeCalls, readsBefore + 1);
      expect(find.byKey(keys.routeEditor.quotaSheet), findsOneWidget);
      expect(
        find.textContaining(
          'dans les outils GPX, le tracé sur la carte est '
          'limité à 10 enregistrements',
        ),
        findsOneWidget,
      );
      expect(
        find.text(
          'Organiser ou administrer une équipe en offre Illimitée lève cette limite ; en être simple membre ne suffit pas.',
        ),
        findsOneWidget,
      );

      // Closing it leaves the form with its drawn track, nothing navigated.
      await tester.tap(find.byKey(keys.routeEditor.quotaClose));
      await settle(tester);
      expect(find.byKey(keys.routeEditor.quotaSheet), findsNothing);
      expect(find.byKey(keys.routeEditor.plannerPreview), findsOneWidget);
      expect(find.text('fiche new1'), findsNothing);
      expect(find.byKey(keys.gpxTools.editorSave), findsOneWidget);
    });
  });

  testWidgets('un lien reçu pendant la saisie demande avant de la jeter '
      '(MOB-294)', (WidgetTester tester) async {
    await open(tester);
    await tester.enterText(find.byKey(keys.gpxTools.editorName), 'Autre nom');
    await tester.pump();

    await expectLinkAsksBeforeDiscarding(
      tester,
      field: find.byKey(keys.gpxTools.editorName),
      typed: 'Autre nom',
    );
  });

  // Enregistré, l'écran relit encore le quota avant de se quitter : ouvert à ce
  // moment-là, le lien verrait sa page remplacée par la fiche.
  testWidgets('un lien reçu pendant l\'enregistrement d\'un tracé attend que '
      'l\'éditeur se quitte (MOB-294)', (WidgetTester tester) async {
    const PlannerQuotaDto remaining = PlannerQuotaDto(
      used: 1,
      limit: 10,
      resetsOn: '2026-12-01',
    );
    final _FakePlannerWeb web = _FakePlannerWeb();
    final _FakeUsersClient users = _FakeUsersClient(remaining);
    final _FakeRepository repo = await open(
      tester,
      previewId: null,
      planner: true,
      quota: remaining,
      users: users,
      web: web,
    );
    await tester.tap(find.byKey(keys.routeEditor.drawButton));
    await settle(tester);
    web.emit(<String, dynamic>{'type': 'ready'});
    await settle(tester);
    web.emit(_done());
    await settle(tester);
    final Finder name = find.byKey(keys.gpxTools.editorName);
    await tester.enterText(name, 'Ma boucle');
    final ReceivedLink link = ReceivedLink.over(tester, name);

    users.gate = Completer<void>();
    await tester.tap(find.byKey(keys.gpxTools.editorSave));
    await settle(tester);
    expect(repo.fromPoints, hasLength(1));
    await link.open();
    expect(link.opened, isFalse);
    expect(ReceivedLink.question, findsNothing);

    users.gate!.complete();
    await link.settle();
    expect(ReceivedLink.question, findsNothing);
    expect(link.opened, isTrue);
  });
}
