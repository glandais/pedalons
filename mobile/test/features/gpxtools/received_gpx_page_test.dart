import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/gpxtools/data/gpx_preview_repository.dart';
import 'package:pedalons/features/gpxtools/data/received_gpx_file.dart';
import 'package:pedalons/features/gpxtools/presentation/pages/received_gpx_page.dart';
import 'package:pedalons/features/routes/domain/gpx_check.dart';
import 'package:pedalons/features/routes/presentation/widgets/editor/gpx_refused_banner.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../routes/route_fixtures.dart';

/// docs/LEDGER_*.md MOB-191 : « Ouvrir avec Pédalons », l'écran « Fichier
/// reçu ».

GpxPreviewDto _created(String id) => GpxPreviewDto(
  id: id,
  name: 'Boucle',
  distance: 1000,
  elevationGain: 10,
  elevationLoss: 10,
  hilliness: 10,
  elevationState: 'HD',
  owned: true,
  createdAt: '2026-11-22T08:00:00Z',
  gpxUrl: '/api/gpx-previews/$id/gpx',
  fitUrl: '/api/gpx-previews/$id/fit',
  drawn: false,
  tracks: const <TrackDto>[],
  waypoints: const <WaypointDto>[],
);

class _FakeRepository implements GpxPreviewRepository {
  /// Les échecs des envois successifs, dans l'ordre ; vide : l'envoi réussit.
  final List<Object> failures = <Object>[];
  final List<String> uploaded = <String>[];
  final List<String> savedTo = <String>[];

  @override
  Future<GpxPreviewDto> createFromFile(
    GpxFile file, {
    String? departure,
    double? averageSpeed,
  }) async {
    uploaded.add(file.name);
    if (failures.isNotEmpty) throw failures.removeAt(0);
    return _created('new1');
  }

  @override
  Future<RouteDto> createRoute(
    String previewId, {
    required String teamSlug,
    required RouteRequest request,
  }) async {
    savedTo.add(teamSlug);
    return RouteDto(
      updatedAt: '2026-01-01T00:00:00Z',
      permissions: kNoPermissions,
      id: 'r1',
      slug: 'aller-retour',
      elevationState: 'HD',
      team: const TeamPublicationDto(
        enableRoutes: true,
        accessible: true,
        id: 't1',
        slug: 'n-peloton',
        name: 'N-Peloton',
        visibility: 'PUBLIC',
      ),
      name: request.name,
      media: request.media,
      distance: 1000,
      elevationGain: 10,
      elevationLoss: 10,
      surfaceType: 'ROAD',
      visibility: 'PUBLIC',
      createdAt: '2026-01-01T10:00:00Z',
      deleted: false,
      tags: const <TagDto>[],
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

DioException _apiError(int status, String code) {
  final RequestOptions options = RequestOptions(path: '/api/gpx-previews');
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response<dynamic>(
      requestOptions: options,
      statusCode: status,
      data: <String, dynamic>{'code': code},
    ),
  );
}

DioException _offline() => DioException(
  requestOptions: RequestOptions(path: '/api/gpx-previews'),
  type: DioExceptionType.connectionError,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late Directory dir;
  setUp(() => dir = Directory.systemTemp.createTempSync('received'));
  tearDown(() => dir.deleteSync(recursive: true));

  GpxFile file(String name, String body) {
    final File f = File('${dir.path}/$name')..writeAsStringSync(body);
    return GpxFile(path: f.path, name: name, size: f.lengthSync());
  }

  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Future<_FakeRepository> open(
    WidgetTester tester,
    GpxFile received, {
    List<Object> failures = const <Object>[],
    List<TeamDetailDto> teams = const <TeamDetailDto>[],
  }) async {
    tester.view.physicalSize = const Size(402 * 3, 900 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final _FakeRepository repository = _FakeRepository()
      ..failures.addAll(failures);
    final GoRouter router = GoRouter(
      // Le parcours enregistré : son adresse suffit au test.
      errorBuilder: (_, GoRouterState s) => Text('page ${s.uri.path}'),
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (_, _) => const Text('accueil'),
          routes: <RouteBase>[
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
          myTeamsProvider.overrideWith((Ref ref) async => teams),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await tester.pump();
    await tester.runAsync(() async {
      showReceivedGpxPage(
        router.routerDelegate.navigatorKey.currentState!,
        received,
      );
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await settle(tester);
    // Le contrôle local lit le fichier sur le disque : une vraie attente.
    for (int i = 0; i < 5; i++) {
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 30)),
      );
      await tester.pump();
    }
    return repository;
  }

  test('seuls file:// et content:// sont des fichiers reçus', () {
    expect(
      isReceivedFileUri(Uri.parse('file:///private/var/Inbox/a.gpx')),
      isTrue,
    );
    expect(
      isReceivedFileUri(Uri.parse('content://com.android.providers/doc/12')),
      isTrue,
    );
    expect(
      isReceivedFileUri(Uri.parse('https://www.pedalons.fr/outils-gpx')),
      isFalse,
    );
  });

  testWidgets('un GPX : son nom, deux choix sans « Fusionner », Visualiser ouvre la fiche '
      'et efface la copie', (WidgetTester tester) async {
    final GpxFile received = file(
      'sortie.gpx',
      '<gpx version="1.1"><metadata><name>Sortie du dimanche</name>'
          '</metadata></gpx>',
    );
    final _FakeRepository repo = await open(tester, received);

    expect(find.text('Fichier reçu'), findsOneWidget);
    expect(find.text('Sortie du dimanche'), findsOneWidget);
    expect(find.text('sortie.gpx'), findsOneWidget);
    expect(find.byKey(keys.gpxTools.receivedView), findsOneWidget);
    expect(find.byKey(keys.gpxTools.receivedSaveToTeam), findsOneWidget);
    expect(find.textContaining('Fusionner'), findsNothing);

    await tester.runAsync(() async {
      await tester.tap(find.byKey(keys.gpxTools.receivedView));
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await settle(tester);

    expect(repo.uploaded, <String>['sortie.gpx']);
    expect(find.text('fiche new1'), findsOneWidget);
    expect(find.byKey(keys.gpxTools.received), findsNothing);
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    expect(File(received.path).existsSync(), isFalse);
  });

  testWidgets('un fichier qui n’est pas un GPX : refusé, rien ne part', (
    WidgetTester tester,
  ) async {
    final _FakeRepository repo = await open(
      tester,
      file('notes.txt', 'pas un gpx'),
    );

    expect(find.byKey(keys.gpxTools.receivedRefused), findsOneWidget);
    await tester.tap(find.byKey(keys.gpxTools.receivedView));
    await settle(tester);
    expect(repo.uploaded, isEmpty);
    expect(find.byKey(keys.gpxTools.received), findsOneWidget);
  });

  Future<void> tapAndWait(WidgetTester tester, Finder target) async {
    await tester.runAsync(() async {
      await tester.tap(target);
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await settle(tester);
  }

  /// Les choix restent fermés : un tapotement n'envoie rien de plus.
  Future<void> expectChoicesClosed(
    WidgetTester tester,
    _FakeRepository repo,
  ) async {
    final int before = repo.uploaded.length;
    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedView));
    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedSaveToTeam));
    expect(repo.uploaded, hasLength(before));
    expect(find.byKey(keys.gpxTools.received), findsOneWidget);
  }

  void expectRefused(GpxFile received, GpxRefusal refusal) {
    expect(find.byKey(keys.gpxTools.receivedRefused), findsOneWidget);
    expect(
      find.descendant(
        of: find.byKey(keys.gpxTools.receivedRefused),
        // Le titre en gras puis le message, dans un seul texte riche.
        matching: find.textContaining(
          gpxRefusalMessage(GpxRefused(received.name, refusal)),
          findRichText: true,
        ),
      ),
      findsOneWidget,
    );
  }

  group('refusé en local, rien ne part', () {
    testWidgets('un fichier de 0 octet', (WidgetTester tester) async {
      final GpxFile received = file('vide.gpx', '');
      final _FakeRepository repo = await open(tester, received);
      expectRefused(received, GpxRefusal.notGpx);
      await expectChoicesClosed(tester, repo);
      expect(repo.uploaded, isEmpty);
    });

    testWidgets('un binaire nommé .gpx', (WidgetTester tester) async {
      final File f = File('${dir.path}/photo.gpx')
        ..writeAsBytesSync(<int>[
          0xFF, 0xD8, 0xFF, 0xE0, //
          for (int i = 0; i < 128; i++) i,
        ]);
      final GpxFile received = GpxFile(
        path: f.path,
        name: 'photo.gpx',
        size: f.lengthSync(),
      );
      final _FakeRepository repo = await open(tester, received);
      expectRefused(received, GpxRefusal.notGpx);
      await expectChoicesClosed(tester, repo);
      expect(repo.uploaded, isEmpty);
    });

    testWidgets('une copie disparue avant l’écran', (
      WidgetTester tester,
    ) async {
      final GpxFile received = GpxFile(
        path: '${dir.path}/parti.gpx',
        name: 'parti.gpx',
        size: 1200,
      );
      final _FakeRepository repo = await open(tester, received);
      expectRefused(received, GpxRefusal.notGpx);
      await expectChoicesClosed(tester, repo);
      expect(repo.uploaded, isEmpty);
    });

    testWidgets('plus de 10 Mio', (WidgetTester tester) async {
      final GpxFile small = file('gros.gpx', '<gpx></gpx>');
      final GpxFile received = GpxFile(
        path: small.path,
        name: small.name,
        size: kGpxMaxBytes + 1,
      );
      final _FakeRepository repo = await open(tester, received);
      expectRefused(received, GpxRefusal.tooLarge);
      await expectChoicesClosed(tester, repo);
      expect(repo.uploaded, isEmpty);
    });
  });

  testWidgets('un <gpx/> sans trace : accepté en local, GPX_EMPTY du serveur '
      'dit « vide », choix fermés, rien ouvert', (WidgetTester tester) async {
    final GpxFile received = file('vide.gpx', '<gpx version="1.1"/>');
    final _FakeRepository repo = await open(
      tester,
      received,
      failures: <Object>[_apiError(400, 'GPX_EMPTY')],
    );
    expect(find.byKey(keys.gpxTools.receivedRefused), findsNothing);

    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedView));

    expect(repo.uploaded, <String>['vide.gpx']);
    expectRefused(received, GpxRefusal.empty);
    expect(find.byKey(keys.gpxTools.receivedError), findsNothing);
    expect(find.textContaining('fiche'), findsNothing);
    await expectChoicesClosed(tester, repo);
    expect(File(received.path).existsSync(), isTrue);
  });

  testWidgets('un XML tronqué : GPX_FAILURE du serveur dit « pas un GPX »', (
    WidgetTester tester,
  ) async {
    final GpxFile received = file(
      'coupe.gpx',
      '<gpx version="1.1"><trk><trkseg><trkpt lat="45.1"',
    );
    final _FakeRepository repo = await open(
      tester,
      received,
      failures: <Object>[_apiError(400, 'GPX_FAILURE')],
    );

    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedSaveToTeam));

    expectRefused(received, GpxRefusal.notGpx);
    expect(find.byKey(keys.gpxTools.saveAsRouteSheet), findsNothing);
    await expectChoicesClosed(tester, repo);
  });

  testWidgets('une erreur réseau : bandeau d’erreur, choix rouverts, un second '
      'essai renvoie le fichier', (WidgetTester tester) async {
    final GpxFile received = file(
      'sortie.gpx',
      '<gpx version="1.1"><trk><name>Boucle</name></trk></gpx>',
    );
    final _FakeRepository repo = await open(
      tester,
      received,
      failures: <Object>[_offline()],
    );

    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedView));

    expect(find.byKey(keys.gpxTools.receivedError), findsOneWidget);
    expect(find.byKey(keys.gpxTools.receivedRefused), findsNothing);
    expect(find.byKey(keys.gpxTools.received), findsOneWidget);

    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedView));

    expect(repo.uploaded, <String>['sortie.gpx', 'sortie.gpx']);
    expect(find.text('fiche new1'), findsOneWidget);
  });

  testWidgets('plusieurs pistes : le nom de la première ; « Enregistrer dans '
      'une équipe » ouvre le parcours, ferme l’écran et efface la copie', (
    WidgetTester tester,
  ) async {
    final GpxFile received = file(
      'deux.gpx',
      '<gpx version="1.1">'
          '<trk><name>Aller</name><trkseg>'
          '<trkpt lat="45.1" lon="5.7"/><trkpt lat="45.2" lon="5.8"/>'
          '</trkseg></trk>'
          '<trk><name>Retour</name><trkseg>'
          '<trkpt lat="45.2" lon="5.8"/><trkpt lat="45.1" lon="5.7"/>'
          '</trkseg></trk></gpx>',
    );
    final _FakeRepository repo = await open(
      tester,
      received,
      teams: <TeamDetailDto>[fixtureRouteTeam(role: 'ORGANIZER')],
    );

    expect(
      tester.widget<Text>(find.byKey(keys.gpxTools.receivedName)).data,
      'Aller',
    );
    expect(find.text('Retour'), findsNothing);

    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedSaveToTeam));
    expect(find.byKey(keys.gpxTools.saveAsRouteSheet), findsOneWidget);
    await tapAndWait(
      tester,
      find.byKey(keys.gpxTools.saveAsRouteTeam('n-peloton')),
    );
    await tapAndWait(tester, find.byKey(keys.gpxTools.saveAsRouteSubmit));

    expect(repo.uploaded, <String>['deux.gpx']);
    expect(repo.savedTo, <String>['n-peloton']);
    expect(find.byKey(keys.gpxTools.received), findsNothing);
    expect(find.textContaining('aller-retour'), findsOneWidget);
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 50)),
    );
    expect(File(received.path).existsSync(), isFalse);
  });

  testWidgets('sans équipe : la feuille le dit, l’écran reste', (
    WidgetTester tester,
  ) async {
    final _FakeRepository repo = await open(
      tester,
      file('sortie.gpx', '<gpx version="1.1"></gpx>'),
    );

    await tapAndWait(tester, find.byKey(keys.gpxTools.receivedSaveToTeam));

    expect(find.byKey(keys.gpxTools.saveAsRouteSheet), findsOneWidget);
    expect(find.text('Aucune équipe où créer un parcours'), findsOneWidget);
    expect(repo.savedTo, isEmpty);
  });
}
