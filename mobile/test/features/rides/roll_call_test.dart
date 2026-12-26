import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/data/roll_call_queue.dart';
import 'package:pedalons/features/rides/presentation/pages/roll_call_page.dart';
import 'package:pedalons/features/rides/presentation/widgets/roll_call_banners.dart';
import 'package:pedalons/features/rides/presentation/widgets/roll_call_button.dart';
import 'package:pedalons/features/rides/providers/roll_call_controller.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/auth_stub.dart';
import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// Le pointage au départ (ledger `API-348`) : la file, ses envois, la page et
/// le bouton.
DioException _refusal(int status, [String? code]) {
  final RequestOptions options = RequestOptions();
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response<Object>(
      requestOptions: options,
      statusCode: status,
      data: <String, Object>{'code': ?code},
    ),
  );
}

DioException _offline() => DioException(
  requestOptions: RequestOptions(),
  type: DioExceptionType.connectionError,
);

/// Le serveur : une liste par groupe, des envois qu'on peut faire échouer ou
/// retenir.
class _Server implements RideRepository {
  final Map<String, bool> people = <String, bool>{'u2': false, 'u3': false};
  final List<Map<String, bool>> sent = <Map<String, bool>>[];
  int calls = 0;
  int reads = 0;
  Object? writeError;
  Object? readError;

  /// Appelé pendant l'envoi, avant la réponse.
  Future<void> Function()? whileSending;

  RollCallDto _list() => RollCallDto(
    people: <RollCallPersonDto>[
      for (final MapEntry<String, bool> p in people.entries)
        RollCallPersonDto(
          user: PublicUserDto(id: p.key, displayName: 'Personne ${p.key}'),
          present: p.value,
        ),
    ],
    presentCount: people.values.where((bool v) => v).length,
    closesAt: '2099-01-01T00:00:00Z',
  );

  @override
  Future<RollCallDto> getRollCall(String t, String r, String g) async {
    reads++;
    if (readError != null) throw readError!;
    return _list();
  }

  @override
  Future<RollCallDto> markRollCall(
    String t,
    String r,
    String g,
    Map<String, bool> marks,
  ) async {
    calls++;
    if (writeError != null) throw writeError!;
    await whileSending?.call();
    sent.add(marks);
    for (final MapEntry<String, bool> m in marks.entries) {
      if (people.containsKey(m.key)) people[m.key] = m.value;
    }
    return _list();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Un appareil qui refuse d'écrire.
class _RefusingPreferences implements SharedPreferences {
  @override
  String? getString(String key) => null;

  @override
  Future<bool> setString(String key, String value) async => false;

  @override
  Future<bool> remove(String key) async => false;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const RollCallWindowDto _window = RollCallWindowDto(
  opensAt: '2026-10-11T03:00:00Z',
  closesAt: '2026-11-10T06:00:00Z',
);

final DateTime _before = DateTime.utc(2026, 10, 11, 5);

RideDto _ride({bool canEdit = false, RollCallWindowDto? window = _window}) =>
    fixtureRide(
      dateTime: '2026-10-11T06:00:00Z',
      groups: <RideGroupDto>[
        fixtureGroup(
          id: 'g1',
          name: 'A',
          leader: const PublicUserDto(id: 'u2', displayName: 'Personne u2'),
        ).copyWith(rollCall: window),
      ],
    ).copyWith(
      permissions: permissionsFor(
        member: true,
        role: canEdit ? 'ORGANIZER' : null,
      ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  late _Server server;
  late DateTime now;
  late StubAuthNotifier auth;

  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    server = _Server();
    now = _before;
  });

  ProviderContainer container({SharedPreferences? preferences}) =>
      ProviderContainer(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(preferences ?? prefs),
          rideRepositoryProvider.overrideWithValue(server),
          rollCallClockProvider.overrideWithValue(() => now),
          authProvider.overrideWith(
            (Ref ref) => auth = StubAuthNotifier(ref, memberSignedIn),
          ),
        ],
      );

  RollCallController controller(ProviderContainer c) =>
      c.read(rollCallProvider.notifier);

  Future<void> mark(ProviderContainer c, String userId, bool present) =>
      controller(c).mark(
        teamSlug: 'n-peloton',
        rideSlug: 'r',
        groupId: 'g1',
        userId: userId,
        present: present,
      );

  String? stored([String account = 'u1']) =>
      prefs.getString(RollCallQueue.keyOf(account));

  const Duration debounce = Duration(milliseconds: 300);

  group('contrôleur', () {
    testWidgets('la coche est écrite avant l\'envoi, sans aucun nom', (
      WidgetTester tester,
    ) async {
      final ProviderContainer c = container();
      await controller(c).load('n-peloton', 'r', 'g1');
      await mark(c, 'u2', true);
      await mark(c, 'u3', true);
      await mark(c, 'u3', false);

      expect(server.calls, 0);
      expect(stored(), contains('"marks":{"u2":true,"u3":false}'));
      expect(stored(), isNot(contains('Personne')));

      await tester.pump(debounce);
      await tester.pump();
      expect(server.sent, <Map<String, bool>>[
        <String, bool>{'u2': true, 'u3': false},
      ]);
      expect(stored(), isNull);
      // La réponse de l'envoi est posée dans le provider.
      expect(
        c.read(rollCallProvider).group('g1').list!.people.first.present,
        isTrue,
      );
      c.dispose();
    });

    testWidgets('sans réseau : gardée, réessayée après 5, 15, 60 puis 60 s', (
      WidgetTester tester,
    ) async {
      final ProviderContainer c = container();
      server.writeError = _offline();
      await mark(c, 'u2', true);
      await tester.pump(debounce);
      expect(server.calls, 1);

      int expected = 1;
      for (final int seconds in <int>[5, 15, 60, 60]) {
        await tester.pump(Duration(seconds: seconds - 1));
        expect(server.calls, expected);
        await tester.pump(const Duration(seconds: 1));
        expect(server.calls, ++expected);
      }
      expect(c.read(rollCallProvider).pendingIn(<String>['g1']), 1);
      expect(stored(), contains('"u2":true'));
      c.dispose();
    });

    testWidgets('5xx : gardée ; au retour au premier plan, elle part', (
      WidgetTester tester,
    ) async {
      final ProviderContainer c = container();
      server.writeError = _refusal(503);
      await mark(c, 'u2', true);
      await tester.pump(debounce);
      expect(stored(), isNotNull);

      server.writeError = null;
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump();
      await tester.pump();
      expect(server.people['u2'], isTrue);
      expect(stored(), isNull);
      c.dispose();
    });

    testWidgets('l\'app relancée renvoie la file à l\'ouverture de la sortie', (
      WidgetTester tester,
    ) async {
      server.writeError = _offline();
      final ProviderContainer first = container();
      await mark(first, 'u2', true);
      await tester.pump(debounce);
      first.dispose();

      server.writeError = null;
      final ProviderContainer second = container();
      await controller(second)
          .openRide('n-peloton', 'nouveau-slug', <String>['g1']);
      await tester.pump();
      expect(server.people['u2'], isTrue);
      expect(stored(), isNull);
      second.dispose();
    });

    testWidgets(
      'recochée pendant l\'envoi : la nouvelle valeur reste et part',
      (WidgetTester tester) async {
        final ProviderContainer c = container();
        server.whileSending = () async {
          server.whileSending = null;
          await mark(c, 'u2', false);
        };
        await mark(c, 'u2', true);
        await tester.pump(debounce);
        await tester.pump();
        expect(stored(), contains('"u2":false'));

        await tester.pump(debounce);
        await tester.pump();
        expect(server.sent.last, <String, bool>{'u2': false});
        expect(stored(), isNull);
        c.dispose();
      },
    );

    for (final (String label, Object error) in <(String, Object)>[
      ('ROLL_CALL_CLOSED', _refusal(409, 'ROLL_CALL_CLOSED')),
      ('403', _refusal(403)),
      ('404', _refusal(404)),
    ]) {
      testWidgets('$label : la file est vidée et les coches perdues comptées', (
        WidgetTester tester,
      ) async {
        final ProviderContainer c = container();
        server.writeError = error;
        await mark(c, 'u2', true);
        await mark(c, 'u3', true);
        await tester.pump(debounce);
        await tester.pump();

        expect(c.read(rollCallProvider).group('g1').lost, 2);
        expect(stored(), isNull);
        await tester.pump(const Duration(minutes: 5));
        expect(server.calls, 1);
        c.dispose();
      });
    }

    testWidgets(
      'une personne partie du groupe est nommée et sa coche retirée',
      (WidgetTester tester) async {
        final ProviderContainer c = container();
        await controller(c).load('n-peloton', 'r', 'g1');
        server.people.remove('u3');
        await mark(c, 'u3', true);
        await tester.pump(debounce);
        await tester.pump();

        expect(c.read(rollCallProvider).group('g1').gone, <String>[
          'Personne u3',
        ]);
        expect(stored(), isNull);
        c.dispose();
      },
    );

    testWidgets('la file d\'un autre compte n\'est ni lue ni envoyée', (
      WidgetTester tester,
    ) async {
      server.writeError = _offline();
      final ProviderContainer c = container();
      await mark(c, 'u2', true);
      await tester.pump(debounce);
      server.writeError = null;

      auth.set(memberSignedIn.copyWith(user: stubMember.copyWith(id: 'autre')));
      expect(c.read(rollCallProvider).pending, isEmpty);
      controller(c).flushAll();
      await tester.pump(const Duration(minutes: 5));
      expect(server.sent, isEmpty);
      // Gardée pour son compte, déconnexion comprise.
      auth.set(nobodySignedIn);
      expect(c.read(rollCallProvider).pending, isEmpty);
      expect(stored(), contains('"u2":true'));

      auth.set(memberSignedIn);
      controller(c).flushAll();
      await tester.pump();
      expect(server.sent, hasLength(1));
      c.dispose();
    });

    testWidgets('une entrée de plus de 30 jours est supprimée à la lecture', (
      WidgetTester tester,
    ) async {
      server.writeError = _offline();
      final ProviderContainer first = container();
      await mark(first, 'u2', true);
      first.dispose();

      now = _before.add(const Duration(days: 29));
      final ProviderContainer kept = container();
      expect(kept.read(rollCallProvider).pending, hasLength(1));
      kept.dispose();

      now = _before.add(const Duration(days: 31));
      final ProviderContainer expired = container();
      expect(expired.read(rollCallProvider).pending, isEmpty);
      expect(stored(), isNull);
      expired.dispose();
    });

    testWidgets('stockage refusé : la file vit en mémoire et part', (
      WidgetTester tester,
    ) async {
      final ProviderContainer c = container(
        preferences: _RefusingPreferences(),
      );
      await mark(c, 'u2', true);
      expect(c.read(rollCallProvider).persisted, isFalse);
      expect(c.read(rollCallProvider).pendingIn(<String>['g1']), 1);
      await tester.pump(debounce);
      await tester.pump();
      expect(server.people['u2'], isTrue);
      c.dispose();
    });

    testWidgets('la suppression du compte vide la file', (
      WidgetTester tester,
    ) async {
      final ProviderContainer c = container();
      server.writeError = _offline();
      await mark(c, 'u2', true);
      await c.read(rollCallQueueProvider).clear('u1');
      expect(stored(), isNull);
      c.dispose();
    });
  });

  Future<void> pump(
    WidgetTester tester,
    Widget home, {
    Brightness brightness = Brightness.light,
    double textScale = 1,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container(),
        child: MaterialApp(
          theme: PedalonsTheme.build(brightness),
          builder: (BuildContext context, Widget? child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
          home: home,
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
  }

  Future<void> close(WidgetTester tester) async {
    final ProviderContainer c = tester
        .widget<UncontrolledProviderScope>(
          find.byType(UncontrolledProviderScope),
        )
        .container;
    await tester.pumpWidget(const SizedBox.shrink());
    c.dispose();
  }

  Widget page({RideDto? ride}) =>
      RollCallPage(ride: ride ?? _ride(), groupId: 'g1', now: _before);

  IconData? box(WidgetTester tester, String userId) => tester
      .widget<Icon>(
        find.descendant(
          of: find.byKey(keys.rollCall.person(userId)),
          matching: find.byType(Icon),
        ),
      )
      .icon;

  group('page', () {
    testWidgets('toute la ligne coche, le compteur suit', (
      WidgetTester tester,
    ) async {
      await pump(tester, page());
      expect(find.text('0 / 2 personnes'), findsOneWidget);
      expect(find.text('au départ'), findsOneWidget);
      expect(find.text('CAPITAINE'), findsOneWidget);
      expect(
        tester.getSize(find.byKey(keys.rollCall.person('u3'))).height,
        greaterThanOrEqualTo(60),
      );

      await tester.tap(find.byKey(keys.rollCall.person('u3')));
      await tester.pump();
      expect(box(tester, 'u3'), PdlIcons.checkboxOn);
      expect(
        tester.getSemantics(find.byKey(keys.rollCall.person('u3'))),
        isSemantics(hasCheckedState: true, isChecked: true),
      );
      expect(find.text('1 / 2 personnes'), findsOneWidget);
      await tester.pump(debounce);
      await tester.pump();
      expect(server.people['u3'], isTrue);

      await tester.tap(find.byKey(keys.rollCall.person('u3')));
      await tester.pump(debounce);
      await tester.pump();
      expect(server.people['u3'], isFalse);
      expect(box(tester, 'u3'), PdlIcons.checkboxOff);
      await close(tester);
    });

    testWidgets(
      'sans réseau : la coche reste, l\'attente se dit, « Envoyer »',
      (WidgetTester tester) async {
        await pump(tester, page());
        server.writeError = _offline();
        await tester.tap(find.byKey(keys.rollCall.person('u3')));
        await tester.pump(debounce);
        await tester.pump();

        expect(box(tester, 'u3'), PdlIcons.checkboxOn);
        expect(
          find.text('1 pointage pas encore envoyé, gardé sur cet appareil.'),
          findsOneWidget,
        );

        server.writeError = null;
        await tester.tap(find.byKey(keys.rollCall.sendNow));
        await tester.pump();
        await tester.pump();
        expect(find.byKey(keys.rollCall.pending), findsNothing);
        expect(server.people['u3'], isTrue);
        await close(tester);
      },
    );

    testWidgets('pointage fermé : les coches perdues sont dites à l\'écran', (
      WidgetTester tester,
    ) async {
      await pump(tester, page());
      server.writeError = _refusal(409, 'ROLL_CALL_CLOSED');
      await tester.tap(find.byKey(keys.rollCall.person('u3')));
      await tester.pump(debounce);
      await tester.pumpAndSettle();

      expect(
        find.textContaining('1 pointage n\'a pas pu être enregistré.'),
        findsOneWidget,
      );
      expect(
        find.textContaining('Le pointage est fermé pour ce groupe.'),
        findsOneWidget,
      );
      await close(tester);
    });

    testWidgets('lecture ratée sans liste : l\'erreur et « Réessayer »', (
      WidgetTester tester,
    ) async {
      server.readError = _offline();
      await pump(tester, page());
      expect(find.byKey(keys.rollCall.error), findsOneWidget);
      expect(find.byKey(keys.rollCall.person('u2')), findsNothing);

      server.readError = null;
      await tester.tap(find.byKey(keys.rollCall.retry));
      await tester.pumpAndSettle();
      expect(find.byKey(keys.rollCall.error), findsNothing);
      expect(find.byKey(keys.rollCall.person('u2')), findsOneWidget);
      await close(tester);
    });

    testWidgets('personne dans le groupe', (WidgetTester tester) async {
      server.people.clear();
      await pump(tester, page());
      expect(find.text('Personne n\'a rejoint ce groupe.'), findsOneWidget);
      await close(tester);
    });

    testWidgets('sombre et texte agrandi, sans débordement', (
      WidgetTester tester,
    ) async {
      server.writeError = _offline();
      await pump(
        tester,
        page(ride: _ride(canEdit: true)),
        brightness: Brightness.dark,
        textScale: 2,
      );
      await tester.tap(find.byKey(keys.rollCall.person('u2')));
      await tester.pump(debounce);
      await tester.pump();
      await tester.scrollUntilVisible(
        find.byKey(keys.rollCall.write),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(tester.takeException(), isNull);
      await close(tester);
    });

    testWidgets(
      '« Écrire au groupe » : qui modifie la sortie, avant le départ',
      (WidgetTester tester) async {
        await pump(tester, page(ride: _ride(canEdit: true)));
        expect(find.byKey(keys.rollCall.write), findsOneWidget);
        await tester.tap(find.byKey(keys.rollCall.write));
        await tester.pumpAndSettle();
        expect(find.byKey(keys.rideMessage.messageField), findsOneWidget);
        await close(tester);

        await pump(tester, page());
        expect(find.byKey(keys.rollCall.write), findsNothing);
        await close(tester);
      },
    );
  });

  group('bouton et bandeau', () {
    Widget button(RideDto ride, DateTime at) => Scaffold(
      body: RideRollCallButton(ride: ride, group: ride.groups.first, now: at),
    );

    testWidgets('selon `rollCall` et l\'heure, jamais selon un rôle', (
      WidgetTester tester,
    ) async {
      Future<void> expectButton(RideDto ride, DateTime at, Matcher m) async {
        await pump(tester, button(ride, at));
        expect(find.byKey(keys.rollCall.open), m);
        await close(tester);
      }

      await expectButton(_ride(), _before, findsOneWidget);
      await expectButton(
        _ride(canEdit: true, window: null),
        _before,
        findsNothing,
      );
      await expectButton(_ride(), DateTime.utc(2026, 10, 11, 2), findsNothing);
      await expectButton(_ride(), DateTime.utc(2026, 11, 11), findsNothing);
    });

    testWidgets('la sortie dit les coches qui attendent', (
      WidgetTester tester,
    ) async {
      await prefs.setString(
        RollCallQueue.keyOf('u1'),
        '{"g1":{"teamSlug":"n-peloton","rideSlug":"r","marks":{"u2":true},'
        '"savedAt":${_before.millisecondsSinceEpoch}}}',
      );
      server.writeError = _offline();
      await pump(tester, Scaffold(body: RideRollCallBanner(ride: _ride())));
      expect(find.byKey(keys.rollCall.pending), findsOneWidget);
      expect(server.calls, 1);
      await close(tester);
    });
  });
}
