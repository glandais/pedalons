import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_manage_menu.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// « Annuler la sortie ? » : le bouton qui ferme dit « Garder la sortie »,
/// jamais « Annuler » à côté de « Annuler la sortie » (ledger `MOB-206`).
class _StubRides implements RideRepository {
  final List<String> statuses = <String>[];

  /// La réponse de `cancellation-reach` ; une erreur, ou une réponse qu'on
  /// retient, à la demande.
  PushReachDto reach = const PushReachDto(
    available: true,
    total: 38,
    reachable: 30,
  );
  Object? reachError;
  Completer<PushReachDto>? reachGate;
  final List<String> reachCalls = <String>[];

  @override
  Future<PushReachDto> cancellationReach(
    String teamSlug,
    String rideSlug,
  ) async {
    reachCalls.add('$teamSlug/$rideSlug');
    final Object? error = reachError;
    if (error != null) throw error;
    return reachGate?.future ?? Future<PushReachDto>.value(reach);
  }

  @override
  Future<RideDto> changeStatus(
    String teamSlug,
    String rideSlug,
    Status status,
  ) async {
    statuses.add('$rideSlug ${status.json}');
    return fixtureRide().copyWith(status: status.json!);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  late _StubRides rides;

  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    rides = _StubRides();
  });

  Future<void> open(
    WidgetTester tester, {
    RideManageAction action = RideManageAction.cancel,
    RideDto? of,
    Brightness brightness = Brightness.light,
    double textScale = 1,
    bool sheet = true,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    final RideDto ride = of ?? fixtureRide();
    final GoRouter router = GoRouter(
      initialLocation: '/',
      routes: <RouteBase>[
        GoRoute(
          path: '/',
          builder: (BuildContext _, GoRouterState _) => Consumer(
            builder: (BuildContext context, WidgetRef ref, Widget? _) =>
                Scaffold(
                  body: TextButton(
                    onPressed: () =>
                        runRideManageAction(context, ref, ride, action),
                    child: const Text('annuler la sortie'),
                  ),
                ),
          ),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideRepositoryProvider.overrideWithValue(rides),
        ],
        child: MaterialApp.router(
          theme: PedalonsTheme.build(brightness),
          routerConfig: router,
          builder: (BuildContext context, Widget? child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
        ),
      ),
    );
    await settle(tester);
    if (!sheet) return;
    await tester.tap(find.text('annuler la sortie'));
    await settle(tester);
  }

  testWidgets('« Garder la sortie » ferme sans rien appeler', (
    WidgetTester tester,
  ) async {
    await open(tester);

    expect(find.text('Annuler la sortie ?'), findsOneWidget);
    expect(find.text('Annuler la sortie'), findsOneWidget);
    expect(find.text('Annuler'), findsNothing);
    await tester.tap(find.text('Garder la sortie'));
    await settle(tester);

    expect(find.text('Annuler la sortie ?'), findsNothing);
    expect(rides.statuses, isEmpty);
  });

  testWidgets('« Annuler la sortie » annule une fois', (
    WidgetTester tester,
  ) async {
    await open(tester);

    await tester.tap(find.byKey(keys.profile.confirmDestructiveButton));
    await settle(tester);

    expect(rides.statuses, hasLength(1));
    expect(rides.statuses.single, endsWith('CANCELLED'));
  });

  // Sans republier aussitôt : on relit d'abord (docs/LEDGER_*.md MOB-278).
  testWidgets('« Rétablir » rend un brouillon', (WidgetTester tester) async {
    await open(tester, action: RideManageAction.reinstate);

    expect(rides.statuses.single, endsWith('DRAFT'));
    expect(find.text('Sortie rétablie, en brouillon'), findsOneWidget);
  });

  group('qui recevra l\'annulation (NOTIF-34)', () {
    final k = keys.rideManage;
    final Finder confirm = find.byKey(keys.profile.confirmDestructiveButton);

    /// Deux groupes : un parti, un à venir le 30 juillet 2035 à 4 h 30 à
    /// Tokyo, le 29 au soir à Paris.
    RideDto ride() => fixtureRide(
      groups: <RideGroupDto>[
        fixtureGroup(id: 'g0', startAt: '2020-01-01T08:00:00Z'),
        fixtureGroup(startAt: '2035-07-29T19:30:00Z'),
      ],
    ).copyWith(timezone: 'Asia/Tokyo');

    String? copied;
    setUp(() {
      copied = null;
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (
            MethodCall call,
          ) async {
            if (call.method == 'Clipboard.setData') {
              copied =
                  (call.arguments as Map<Object?, Object?>)['text'] as String?;
            }
            return null;
          });
    });
    tearDown(
      () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, null),
    );

    testWidgets('le nombre, lu à l\'ouverture seulement', (
      WidgetTester tester,
    ) async {
      await open(tester, of: ride(), sheet: false);
      expect(find.text('annuler la sortie'), findsOneWidget);
      expect(rides.reachCalls, isEmpty);

      await tester.tap(find.text('annuler la sortie'));
      await settle(tester);

      expect(rides.reachCalls, <String>['n-peloton/np-665']);
      expect(
        find.text(
          'Au moins 30 personnes sur 38 devraient recevoir une notification '
          'push.',
        ),
        findsOneWidget,
      );
      expect(
        find.text('Les autres ne le verront qu\'en ouvrant le site ou l\'app.'),
        findsOneWidget,
      );
      expect(find.textContaining('8 personnes'), findsNothing);
      expect(find.text('Prévenir aussi ailleurs'), findsOneWidget);
    });

    testWidgets('une seconde ouverture relit le nombre', (
      WidgetTester tester,
    ) async {
      await open(tester, of: ride());
      await tester.tap(find.text('Garder la sortie'));
      await settle(tester);
      expect(rides.reachCalls, hasLength(1));

      rides.reach = const PushReachDto(
        available: true,
        total: 38,
        reachable: 20,
      );
      await tester.tap(find.text('annuler la sortie'));
      await settle(tester);

      expect(rides.reachCalls, hasLength(2));
      expect(find.textContaining('20 personnes sur 38'), findsOneWidget);
      expect(find.textContaining('30 personnes sur 38'), findsNothing);
    });

    testWidgets('presse-papiers refusé : c\'est dit, le message reste', (
      WidgetTester tester,
    ) async {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (
            MethodCall call,
          ) async {
            if (call.method == 'Clipboard.setData') {
              throw PlatformException(code: 'refused');
            }
            return null;
          });
      await open(tester, of: ride());

      await tester.tap(find.byKey(k.copyMessage));
      await settle(tester);

      expect(tester.takeException(), isNull);
      expect(
        find.text('Copie impossible : sélectionnez le message pour le copier.'),
        findsOneWidget,
      );
      expect(find.text('Message copié'), findsNothing);
      expect(find.textContaining('est annulée.'), findsOneWidget);
    });

    testWidgets('copier : le message en entier, le départ à venir dans le '
        'fuseau de la sortie, et le retour dans la feuille', (
      WidgetTester tester,
    ) async {
      await open(tester, of: ride());

      await tester.tap(find.byKey(k.copyMessage));
      await settle(tester);

      expect(
        copied,
        'La sortie « N-Peloton #665 » (lun. 30 juil. 2035 · 04:30) est annulée.',
      );
      expect(find.text(copied!), findsOneWidget);
      expect(find.text('Message copié'), findsOneWidget);
      expect(find.text('Annuler la sortie ?'), findsOneWidget);
      expect(rides.statuses, isEmpty);
    });

    testWidgets('nombre retenu : la phrase sans nombre', (
      WidgetTester tester,
    ) async {
      rides.reach = const PushReachDto(available: true, total: 4);
      await open(tester, of: ride());

      expect(
        find.text(
          'Les personnes qui n\'ont pas activé les notifications push ne le '
          'verront qu\'en ouvrant le site ou l\'app.',
        ),
        findsOneWidget,
      );
      expect(find.textContaining('devraient recevoir'), findsNothing);
      expect(find.byKey(k.copyMessage), findsOneWidget);
    });

    for (final (String name, PushReachDto? answer) in <(String, PushReachDto?)>[
      (
        'push absent du serveur',
        const PushReachDto(available: false, total: 38),
      ),
      ('personne à compter', const PushReachDto(available: true, total: 0)),
      ('échec (ancien serveur)', null),
    ]) {
      testWidgets('$name : aucun nombre, le message reste, on annule', (
        WidgetTester tester,
      ) async {
        if (answer == null) {
          rides.reachError = DioException(
            requestOptions: RequestOptions(),
            type: DioExceptionType.badResponse,
          );
        } else {
          rides.reach = answer;
        }
        await open(tester, of: ride());

        expect(find.textContaining('notification'), findsNothing);
        expect(find.byType(PdlSkeleton), findsNothing);
        expect(find.byKey(k.copyMessage), findsOneWidget);
        await tester.tap(confirm);
        await settle(tester);
        expect(rides.statuses, <String>['np-665 CANCELLED']);
      });
    }

    testWidgets('pendant le chargement, on annule quand même', (
      WidgetTester tester,
    ) async {
      rides.reachGate = Completer<PushReachDto>();
      await open(tester, of: ride());

      expect(find.byType(PdlSkeleton), findsOneWidget);
      await tester.tap(confirm);
      await settle(tester);

      expect(rides.statuses, <String>['np-665 CANCELLED']);
    });

    testWidgets('sans personne à prévenir : ni appel, ni bloc', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        of: fixtureRide(
          groups: <RideGroupDto>[
            fixtureGroup(startAt: '2035-07-29T19:30:00Z', countParticipants: 0),
          ],
        ),
      );

      expect(rides.reachCalls, isEmpty);
      expect(find.byKey(k.cancelReach), findsNothing);
    });

    testWidgets('grand texte, sombre, 390 × 844 : le corps défile, les '
        'boutons restent à l\'écran', (WidgetTester tester) async {
      await open(tester, of: ride(), brightness: Brightness.dark, textScale: 2);

      expect(tester.takeException(), isNull);
      expect(tester.getBottomLeft(confirm).dy, lessThanOrEqualTo(844));
      await tester.ensureVisible(find.byKey(k.copyMessage));
      await settle(tester);
      await tester.tap(find.byKey(k.copyMessage));
      await settle(tester);
      expect(copied, isNotNull);
      await tester.tap(confirm);
      await settle(tester);
      expect(rides.statuses, <String>['np-665 CANCELLED']);
    });
  });
}

Future<void> settle(WidgetTester tester) async {
  for (int i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}
