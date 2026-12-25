import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show FutureProviderFamily;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/api_error_handler.dart';
import 'package:pedalons/core/utils/provider_retry.dart';
import 'package:pedalons/core/widgets/refresh_failure.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

/// Ledger `MOB-298` — l'échec d'un geste de relecture : noté après le dernier
/// essai, effacé par toute lecture réussie.
DioException _offline() => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.connectionError,
);

DioException _status(int status) => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.badResponse,
  response: Response<Object?>(
    requestOptions: RequestOptions(path: '/'),
    statusCode: status,
  ),
);

/// Un détail dont chaque lecture est dictée par le test.
class _Detail {
  _Detail() {
    provider = FutureProvider.autoDispose<int>((Ref ref) {
      calls++;
      return load();
    });
  }

  late final FutureProvider<int> provider;
  int calls = 0;
  Future<int> Function() load = () async => 1;

  void succeed() => load = () async => calls;
  void fail(Object error) => load = () => Future<int>.error(error);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  /// La fiche ouverte : son détail et l'échec sont écoutés, avec la politique
  /// de nouvel essai de l'app.
  Future<(ProviderContainer, ProviderSubscription<ApiError?>)> open(
    WidgetTester tester,
    _Detail detail,
  ) async {
    final ProviderContainer container = ProviderContainer(retry: providerRetry);
    addTearDown(container.dispose);
    container.listen(detail.provider, (_, _) {});
    final ProviderSubscription<ApiError?> failure = container.listen(
      refreshFailureProvider(detail.provider),
      (_, _) {},
    );
    await tester.pump();
    return (container, failure);
  }

  Future<void> reread(ProviderContainer container, _Detail detail) =>
      container.read(refreshFailureProvider(detail.provider).notifier).reread();

  Future<void> wait(WidgetTester tester) async {
    for (int i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 500));
    }
  }

  testWidgets('la même fiche donne la même clé', (WidgetTester tester) async {
    final FutureProviderFamily<int, String> family =
        FutureProvider.family<int, String>((Ref ref, String key) async => 1);
    expect(
      refreshFailureProvider(family('a')),
      refreshFailureProvider(family('a')),
    );
    expect(
      refreshFailureProvider(family('a')),
      isNot(refreshFailureProvider(family('b'))),
    );
  });

  testWidgets('rien avant le dernier essai', (WidgetTester tester) async {
    final _Detail detail = _Detail();
    final (
      ProviderContainer container,
      ProviderSubscription<ApiError?> failure,
    ) = await open(
      tester,
      detail,
    );
    detail.fail(_offline());
    bool done = false;
    unawaited(reread(container, detail).then((_) => done = true));

    // Essais à 0, 0,5 et 1,5 s ; le dernier à 3,5 s.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pump(const Duration(milliseconds: 1100));
    expect(detail.calls, 4);
    expect(failure.read(), isNull);
    expect(done, isFalse);

    await wait(tester);
    expect(detail.calls, 5);
    expect(done, isTrue);
    expect(failure.read()!.isOffline, isTrue);
  });

  testWidgets('chaque geste a tous ses essais, même après une panne', (
    WidgetTester tester,
  ) async {
    final _Detail detail = _Detail();
    final (
      ProviderContainer container,
      ProviderSubscription<ApiError?> failure,
    ) = await open(
      tester,
      detail,
    );
    // Une relecture de fond épuise les nouveaux essais.
    detail.fail(_offline());
    container.invalidate(detail.provider);
    await wait(tester);
    expect(detail.calls, 5);

    unawaited(reread(container, detail));
    await wait(tester);
    expect(detail.calls, 9);
    expect(failure.read(), isNotNull);

    // Une coupure d'un seul essai : le geste aboutit.
    detail.load = () => detail.calls == 10
        ? Future<int>.error(_offline())
        : Future<int>.value(detail.calls);
    unawaited(reread(container, detail));
    await wait(tester);
    expect(detail.calls, 11);
    expect(failure.read(), isNull);
  });

  testWidgets('un essai qui aboutit ne note rien', (WidgetTester tester) async {
    final _Detail detail = _Detail();
    final (
      ProviderContainer container,
      ProviderSubscription<ApiError?> failure,
    ) = await open(
      tester,
      detail,
    );
    detail.load = () {
      if (detail.calls == 2) return Future<int>.error(_offline());
      return Future<int>.value(detail.calls);
    };
    unawaited(reread(container, detail));
    await wait(tester);

    expect(detail.calls, 3);
    expect(failure.read(), isNull);
  });

  for (final int status in <int>[403, 404]) {
    testWidgets('un refus ($status) ne note rien et efface l\'échec d\'avant', (
      WidgetTester tester,
    ) async {
      final _Detail detail = _Detail();
      final (
        ProviderContainer container,
        ProviderSubscription<ApiError?> failure,
      ) = await open(
        tester,
        detail,
      );
      detail.fail(_offline());
      unawaited(reread(container, detail));
      await wait(tester);
      expect(failure.read(), isNotNull);

      detail.fail(_status(status));
      unawaited(reread(container, detail));
      await wait(tester);
      expect(failure.read(), isNull);
    });
  }

  testWidgets('une relecture de fond en échec reste muette', (
    WidgetTester tester,
  ) async {
    final _Detail detail = _Detail();
    final (
      ProviderContainer container,
      ProviderSubscription<ApiError?> failure,
    ) = await open(
      tester,
      detail,
    );
    detail.fail(_offline());
    container.invalidate(detail.provider);
    await wait(tester);

    expect(failure.read(), isNull);
  });

  testWidgets('effacé par une lecture réussie venue d\'ailleurs, pas par un '
      'rechargement en cours', (WidgetTester tester) async {
    final _Detail detail = _Detail();
    final (
      ProviderContainer container,
      ProviderSubscription<ApiError?> failure,
    ) = await open(
      tester,
      detail,
    );
    detail.fail(_offline());
    unawaited(reread(container, detail));
    await wait(tester);
    expect(failure.read(), isNotNull);

    final Completer<int> pending = Completer<int>();
    detail.load = () => pending.future;
    container.invalidate(detail.provider);
    await tester.pump();
    expect(failure.read(), isNotNull);

    pending.complete(2);
    await tester.pump();
    await tester.pump();
    expect(failure.read(), isNull);
  });

  testWidgets('un geste plus ancien ne pose pas d\'échec sur un plus récent '
      'réussi', (WidgetTester tester) async {
    final _Detail detail = _Detail();
    final (
      ProviderContainer container,
      ProviderSubscription<ApiError?> failure,
    ) = await open(
      tester,
      detail,
    );
    final Completer<int> first = Completer<int>();
    detail.load = () => first.future;
    unawaited(reread(container, detail));
    await tester.pump();

    detail.succeed();
    unawaited(reread(container, detail));
    await tester.pump();
    first.completeError(_status(500));
    await wait(tester);

    expect(failure.read(), isNull);
  });

  testWidgets('libéré pendant l\'attente : pas d\'exception', (
    WidgetTester tester,
  ) async {
    final _Detail detail = _Detail();
    final (
      ProviderContainer container,
      ProviderSubscription<ApiError?> failure,
    ) = await open(
      tester,
      detail,
    );
    final Completer<int> pending = Completer<int>();
    detail.load = () => pending.future;
    bool done = false;
    unawaited(reread(container, detail).then((_) => done = true));
    await tester.pump();

    failure.close();
    await tester.pump();
    pending.completeError(_status(500));
    await wait(tester);

    expect(done, isTrue);
    expect(tester.takeException(), isNull);
  });

  group('le bandeau', () {
    Future<_Detail> mount(
      WidgetTester tester, {
      required Future<void> Function() onRetry,
    }) async {
      final _Detail detail = _Detail();
      await tester.pumpWidget(
        ProviderScope(
          retry: (int _, Object _) => null,
          child: MaterialApp(
            theme: PedalonsTheme.build(Brightness.light),
            home: Scaffold(
              body: Consumer(
                builder: (BuildContext _, WidgetRef ref, Widget? _) {
                  ref.watch(detail.provider);
                  return RefreshFailureBanner(
                    detail: detail.provider,
                    onRetry: onRetry,
                  );
                },
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      return detail;
    }

    Future<void> fail(WidgetTester tester, _Detail detail, Object error) async {
      detail.fail(error);
      unawaited(
        ProviderScope.containerOf(
          tester.element(find.byType(RefreshFailureBanner)),
        ).read(refreshFailureProvider(detail.provider).notifier).reread(),
      );
      await tester.pump();
      await tester.pump();
    }

    for (final (String name, Object error, String text)
        in <(String, Object, String)>[
          ('hors ligne', _offline(), 'Pas de connexion : cette page garde'),
          ('autre erreur', _status(500), 'Cette page garde la dernière'),
        ]) {
      testWidgets('vide sans échec, puis le texte : $name', (
        WidgetTester tester,
      ) async {
        final _Detail detail = await mount(tester, onRetry: () async {});
        expect(find.byKey(keys.refreshFailure.banner), findsNothing);

        await fail(tester, detail, error);
        expect(find.textContaining(text, findRichText: true), findsOneWidget);
        expect(
          find.textContaining('Actualisation impossible.', findRichText: true),
          findsOneWidget,
        );
      });
    }

    testWidgets('« Réessayer » en cours : le bandeau reste, le bouton charge '
        'et n\'appelle qu\'une fois ; quitter ne lève rien', (
      WidgetTester tester,
    ) async {
      final Completer<void> gate = Completer<void>();
      int retries = 0;
      final _Detail detail = await mount(
        tester,
        onRetry: () {
          retries++;
          return gate.future;
        },
      );
      await fail(tester, detail, _offline());

      await tester.tap(find.byKey(keys.refreshFailure.retryButton));
      await tester.pump();
      expect(find.byKey(keys.refreshFailure.banner), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      await tester.tap(find.byKey(keys.refreshFailure.retryButton));
      expect(retries, 1);

      await tester.pumpWidget(const SizedBox());
      gate.complete();
      await tester.pump();
      expect(tester.takeException(), isNull);
    });
  });
}
