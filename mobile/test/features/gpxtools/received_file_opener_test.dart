import 'dart:async';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/gpxtools/data/gpx_preview_repository.dart';
import 'package:pedalons/features/gpxtools/data/received_gpx_file.dart';
import 'package:pedalons/features/gpxtools/presentation/received_file_opener.dart';
import 'package:pedalons/features/routes/domain/gpx_check.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';

/// docs/LEDGER_*.md MOB-191 : de l'adresse remise par le système jusqu'à
/// « Fichier reçu », session ouverte ou non (GRILL Q11). Le routeur est un vrai
/// `GoRouter` dont la redirection suit la session, comme `routerProvider` :
/// la connexion remplace la page de connexion par l'accueil, et « Fichier
/// reçu » doit arriver par-dessus — et y rester.

class _FakeReader implements ReceivedFileReader {
  _FakeReader(this.result);

  /// Ce que rend la lecture ; une exception est levée.
  Object? result;
  final List<Uri> reads = <Uri>[];

  @override
  Future<GpxFile?> read(Uri uri) async {
    reads.add(uri);
    final Object? r = result;
    if (r is Exception) throw r;
    return r as GpxFile?;
  }
}

class _NoRepository implements GpxPreviewRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const String _unreadable =
    "Ce fichier n'a pas pu être lu. Enregistrez-le dans vos fichiers, puis "
    'ouvrez-le depuis Outils GPX.';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late Directory dir;
  setUp(() => dir = Directory.systemTemp.createTempSync('opener'));
  tearDown(() => dir.deleteSync(recursive: true));

  final Uri uri = Uri.parse('file:///data/cache/received/sortie.gpx');

  GpxFile copy() {
    final File f = File('${dir.path}/sortie.gpx')
      ..writeAsStringSync(
        '<gpx version="1.1"><trk><name>Boucle</name></trk></gpx>',
      );
    return GpxFile(path: f.path, name: 'sortie.gpx', size: f.lengthSync());
  }

  /// Quelques images, et le temps réel qu'il faut à la lecture du fichier.
  Future<void> settle(WidgetTester tester) async {
    for (int i = 0; i < 12; i++) {
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 20)),
      );
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Future<
    ({GoRouter router, ValueNotifier<bool> signedIn, ReceivedFileOpener opener})
  >
  mount(
    WidgetTester tester,
    _FakeReader reader, {
    bool signedIn = false,
    DateTime Function()? now,
  }) async {
    tester.view.physicalSize = const Size(402 * 3, 900 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final ValueNotifier<bool> session = ValueNotifier<bool>(signedIn);
    addTearDown(session.dispose);
    final GoRouter router = GoRouter(
      refreshListenable: session,
      redirect: (_, GoRouterState state) {
        final bool atLogin = state.matchedLocation == '/connexion';
        if (!session.value) return atLogin ? null : '/connexion';
        return atLogin ? '/' : null;
      },
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (_, _) => const Scaffold(body: Text('accueil')),
        ),
        GoRoute(
          path: '/connexion',
          builder: (_, _) => const Scaffold(body: Text('connexion')),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          gpxPreviewRepositoryProvider.overrideWithValue(_NoRepository()),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(Brightness.light),
          routerConfig: router,
        ),
      ),
    );
    await tester.pump();
    final ReceivedFileOpener opener = ReceivedFileOpener(
      reader: () => reader,
      whenNavigable: () async {},
      // Comme `_DeepLinkHandler._whenSignedIn` : la connexion, puis une
      // image pour laisser la redirection construire l'écran où elle mène.
      whenSignedIn: () async {
        if (session.value) return;
        final Completer<void> done = Completer<void>();
        void listener() {
          if (session.value && !done.isCompleted) done.complete();
        }

        session.addListener(listener);
        await done.future;
        session.removeListener(listener);
        await WidgetsBinding.instance.endOfFrame;
      },
      navigator: () => router.routerDelegate.navigatorKey.currentState,
      isActive: () => true,
      now: now ?? DateTime.now,
    );
    return (router: router, signedIn: session, opener: opener);
  }

  final Finder receivedPage = find.byKey(keys.gpxTools.received);

  testWidgets('hors session : lu tout de suite, l’écran attend la connexion, '
      'la copie reste ; connecté, il vient par-dessus l’accueil et y reste', (
    WidgetTester tester,
  ) async {
    final GpxFile received = copy();
    final _FakeReader reader = _FakeReader(received);
    final m = await mount(tester, reader);
    expect(find.text('connexion'), findsOneWidget);

    unawaited(m.opener.open(uri));
    await settle(tester);

    expect(reader.reads, <Uri>[uri]);
    expect(receivedPage, findsNothing);
    expect(find.text('connexion'), findsOneWidget);
    expect(File(received.path).existsSync(), isTrue);

    m.signedIn.value = true;
    await settle(tester);

    expect(receivedPage, findsOneWidget);
    expect(find.text('accueil', skipOffstage: false), findsOneWidget);
    expect(find.text('connexion', skipOffstage: false), findsNothing);
    // Une route posée sur la page de connexion partirait avec elle.
    await settle(tester);
    expect(receivedPage, findsOneWidget);
    expect(File(received.path).existsSync(), isTrue);
  });

  testWidgets('déjà connecté : l’écran s’ouvre sans attendre', (
    WidgetTester tester,
  ) async {
    final _FakeReader reader = _FakeReader(copy());
    final m = await mount(tester, reader, signedIn: true);

    unawaited(m.opener.open(uri));
    await settle(tester);

    expect(receivedPage, findsOneWidget);
  });

  testWidgets('illisible hors session : rien avant la connexion, le message '
      'après', (WidgetTester tester) async {
    final _FakeReader reader = _FakeReader(null);
    final m = await mount(tester, reader);

    unawaited(m.opener.open(uri));
    await settle(tester);
    expect(find.text(_unreadable), findsNothing);

    m.signedIn.value = true;
    await settle(tester);

    expect(find.text(_unreadable), findsOneWidget);
    expect(receivedPage, findsNothing);
  });

  testWidgets('un lecteur qui lève : le message « illisible », pas une '
      'exception', (WidgetTester tester) async {
    final _FakeReader reader = _FakeReader(
      const FileSystemException('copie refusée'),
    );
    final m = await mount(tester, reader, signedIn: true);

    await tester.runAsync(() => m.opener.open(uri));
    await settle(tester);

    expect(find.text(_unreadable), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('le même fichier remis deux fois en moins de 5 s n’ouvre qu’un '
      'écran ; plus tard, il rouvre', (WidgetTester tester) async {
    DateTime clock = DateTime(2026, 12, 18, 8);
    final _FakeReader reader = _FakeReader(copy());
    final m = await mount(tester, reader, signedIn: true, now: () => clock);

    unawaited(m.opener.open(uri));
    clock = clock.add(const Duration(seconds: 4));
    unawaited(m.opener.open(uri));
    await settle(tester);

    expect(reader.reads, hasLength(1));
    expect(receivedPage, findsOneWidget);

    await tester.runAsync(() async {
      await tester.tap(find.byKey(keys.gpxTools.receivedClose));
      await Future<void>.delayed(const Duration(milliseconds: 20));
    });
    await settle(tester);
    await tester.pumpAndSettle();
    expect(receivedPage, findsNothing);

    reader.result = copy();
    clock = clock.add(const Duration(seconds: 2));
    unawaited(m.opener.open(uri));
    await settle(tester);

    expect(reader.reads, hasLength(2));
    expect(receivedPage, findsOneWidget);
  });
}
