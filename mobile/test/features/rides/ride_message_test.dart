import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_message_sheet.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// « Écrire aux personnes inscrites » (ledger `NOTIF-33`) : le choix du
/// destinataire, la borne, et un échec qui garde le brouillon.
class _StubRides implements RideRepository {
  final List<(String, String?)> sent = <(String, String?)>[];
  int? retryAfter;
  Completer<void>? hold;

  @override
  Future<int> sendMessage(
    String teamSlug,
    String rideSlug,
    String message, {
    String? groupId,
  }) async {
    await hold?.future;
    final int? wait = retryAfter;
    if (wait != null) {
      final RequestOptions options = RequestOptions();
      throw DioException(
        requestOptions: options,
        response: Response<Object>(
          requestOptions: options,
          statusCode: 429,
          headers: Headers.fromMap(<String, List<String>>{
            'retry-after': <String>['$wait'],
          }),
          data: <String, Object>{'code': 'RIDE_MESSAGE_RATE_LIMITED'},
        ),
      );
    }
    sent.add((message, groupId));
    return 4;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  late _StubRides rides;
  int? result;

  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    rides = _StubRides();
    result = null;
  });

  /// Une sortie de demain à deux groupes inscrits, ou un seul.
  RideDto upcoming({int groups = 2}) {
    final RideDto ride = fixtureRide();
    final String start = DateTime.now()
        .add(const Duration(days: 1))
        .toUtc()
        .toIso8601String();
    return ride.copyWith(
      groups: <RideGroupDto>[
        for (int i = 0; i < groups; i++)
          ride.groups.first.copyWith(
            id: 'g$i',
            name: i == 0 ? 'A' : 'B',
            startAt: start,
            countParticipants: 2 + i,
          ),
      ],
    );
  }

  Future<void> open(WidgetTester tester, RideDto ride) async {
    tester.view.physicalSize = const Size(390, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideRepositoryProvider.overrideWithValue(rides),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: Scaffold(
            body: Builder(
              builder: (BuildContext context) => TextButton(
                onPressed: () async =>
                    result = await showRideMessageSheet(context, ride: ride),
                child: const Text('ouvrir'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('ouvrir'));
    await tester.pumpAndSettle();
  }

  Future<void> send(WidgetTester tester, String text) async {
    await tester.enterText(find.byKey(keys.rideMessage.messageField), text);
    await tester.pump();
    await tester.tap(find.byKey(keys.rideMessage.sendButton));
    await tester.pumpAndSettle();
  }

  testWidgets('à tout le monde par défaut, sans groupe dans l’envoi', (
    WidgetTester tester,
  ) async {
    await open(tester, upcoming());
    expect(find.text('Toutes les personnes inscrites (5)'), findsOneWidget);

    await send(tester, '  Rendez-vous au parking.  ');

    expect(rides.sent, <(String, String?)>[('Rendez-vous au parking.', null)]);
    expect(result, 4);
  });

  testWidgets('à un seul groupe', (WidgetTester tester) async {
    await open(tester, upcoming());
    await tester.tap(find.byKey(keys.rideMessage.group('g1')));
    await send(tester, 'Rythme abaissé.');

    expect(rides.sent, <(String, String?)>[('Rythme abaissé.', 'g1')]);
  });

  testWidgets('un seul groupe inscrit : rien à choisir', (
    WidgetTester tester,
  ) async {
    await open(tester, upcoming(groups: 1));

    expect(find.byKey(keys.rideMessage.everyone), findsNothing);
  });

  testWidgets('vide ou au-delà de 280 caractères, rien ne part', (
    WidgetTester tester,
  ) async {
    await open(tester, upcoming());
    await send(tester, '   ');
    await send(tester, 'a' * (kRideMessageMaxLength + 1));
    expect(rides.sent, isEmpty);

    await send(tester, 'a' * kRideMessageMaxLength);
    expect(rides.sent, hasLength(1));
  });

  testWidgets(
    'pendant l’envoi, ni l’appui à côté ni le glissement ne ferment',
    (WidgetTester tester) async {
      rides.hold = Completer<void>();
      await open(tester, upcoming());
      await tester.enterText(
        find.byKey(keys.rideMessage.messageField),
        'Rendez-vous au parking.',
      );
      await tester.pump();
      await tester.tap(find.byKey(keys.rideMessage.sendButton));
      await tester.pump();

      await tester.tapAt(const Offset(20, 20));
      await tester.pump(const Duration(seconds: 1));
      await tester.fling(
        find.text('Écrire aux personnes inscrites'),
        const Offset(0, 600),
        2000,
      );
      await tester.pump(const Duration(seconds: 1));
      expect(find.byKey(keys.rideMessage.messageField), findsOneWidget);

      rides.hold!.complete();
      await tester.pumpAndSettle();
      expect(result, 4);
    },
  );

  for (final (int seconds, String delay) in <(int, String)>[
    (90, '2 minutes'),
    (3 * 3600, '3 heures'),
  ]) {
    testWidgets('quota : « $delay », le brouillon reste', (
      WidgetTester tester,
    ) async {
      rides.retryAfter = seconds;
      await open(tester, upcoming());
      await send(tester, 'Rendez-vous au parking.');

      expect(
        find.text('Trop de messages envoyés. Réessayez dans $delay.'),
        findsOneWidget,
      );
      expect(find.text('Rendez-vous au parking.'), findsOneWidget);
      expect(result, isNull);
    });
  }
}
