import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_participation_controller.dart';

import 'trip_fixtures.dart';

/// S24-6 — la participation à un voyage.
///
/// Trois choses s'y vérifient, et ce sont les trois que la v1 ratait : la
/// bascule est optimiste, un échec rétablit l'état d'avant au lieu d'en
/// inventer un, et `registered` fait foi — plus aucune déduction en cherchant
/// l'utilisateur courant dans `participants[]`, une liste vide sans droit de
/// lecture.
class _FakeTripRepository implements TripRepository {
  _FakeTripRepository(this._trip);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  TripDto _trip;

  int joins = 0;
  int leaves = 0;
  Object? error;

  /// Bloque l'appel jusqu'à ce que le test le libère, pour observer l'état
  /// pendant que la requête est en vol.
  Completer<void>? gate;

  /// Les lectures du détail : comptées, retenues, ou en échec.
  int reads = 0;
  Completer<void>? readGate;
  Object? readError;

  void serve(TripDto trip) => _trip = trip;

  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) async {
    reads++;
    if (readGate != null) await readGate!.future;
    if (readError != null) throw readError!;
    return _trip;
  }

  @override
  Future<TripWeatherDto> getTripWeather(String t, String s) =>
      throw UnimplementedError('la météo ne concerne pas ces tests');

  @override
  Future<TripParticipationDto> joinTrip(
    String teamSlug,
    String tripSlug,
  ) async {
    joins++;
    if (gate != null) await gate!.future;
    if (error != null) throw error!;
    return const TripParticipationDto(id: 'p1', userId: 'u0');
  }

  @override
  Future<void> leaveTrip(String teamSlug, String tripSlug) async {
    leaves++;
    if (gate != null) await gate!.future;
    if (error != null) throw error!;
  }
}

DioException _apiError(String code, {int status = 400}) => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.badResponse,
  response: Response<Map<String, dynamic>>(
    requestOptions: RequestOptions(path: '/'),
    statusCode: status,
    data: <String, dynamic>{'code': code},
  ),
);

/// Un geste de participation : l'état d'avant, celui d'après, l'appel.
typedef _Gesture = ({
  bool from,
  bool to,
  Future<void> Function(TripParticipationController controller) run,
});

/// Aucune réponse : le réseau est coupé.
DioException _offline() => DioException(
  requestOptions: RequestOptions(path: '/'),
  type: DioExceptionType.connectionError,
);

/// Un nouvel essai, tout de suite : la relecture repasse par un chargement qui
/// porte la valeur **et** l'erreur, comme avec le `providerRetry` de l'app.
Duration? _retryOnce(int count, Object _) => count == 0 ? Duration.zero : null;

Duration? _noRetry(int _, Object _) => null;

void main() {
  const TripKey key = TripKey(teamSlug: 'n-peloton', tripSlug: 'gtmc-bromance');

  Future<(ProviderContainer, _FakeTripRepository)> boot(
    TripDto trip, {
    Duration? Function(int, Object)? retry,
  }) async {
    final _FakeTripRepository repo = _FakeTripRepository(trip);
    final ProviderContainer container = ProviderContainer(
      retry: retry,
      overrides: [tripRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(container.dispose);
    container.listen(
      tripParticipationProvider(key),
      (TripParticipationState? previous, TripParticipationState next) {},
      fireImmediately: true,
    );
    await container.read(tripDetailProvider(key).future);
    return (container, repo);
  }

  test('participer bascule avant la réponse du réseau', () async {
    final (ProviderContainer container, _FakeTripRepository repo) = await boot(
      fixtureTrip(participantCount: 3),
    );
    repo.gate = Completer<void>();

    final Future<void> pending = container
        .read(tripParticipationProvider(key).notifier)
        .join();

    final TripParticipationState optimistic = container.read(
      tripParticipationProvider(key),
    );
    expect(optimistic.pending, isTrue);
    expect(optimistic.trip.value!.registered, isTrue);
    expect(optimistic.trip.value!.participantCount, 4);

    repo.serve(fixtureTrip(registered: true, participantCount: 4));
    repo.gate!.complete();
    await pending;

    expect(repo.joins, 1);
    expect(container.read(tripParticipationProvider(key)).failure, isNull);
    expect(container.read(tripParticipationProvider(key)).pending, isFalse);
  });

  test('un échec rétablit l\'état d\'avant, entier', () async {
    final (ProviderContainer container, _FakeTripRepository repo) = await boot(
      fixtureTrip(participantCount: 3),
    );
    repo.error = _apiError('CONFLICT', status: 409);

    await container.read(tripParticipationProvider(key).notifier).join();

    final TripParticipationState after = container.read(
      tripParticipationProvider(key),
    );
    expect(after.failure, isNotNull);
    expect(after.pending, isFalse);
    expect(after.trip.value!.registered, isFalse);
    expect(after.trip.value!.participantCount, 3);
  });

  test('un 403 devient le motif « réservé aux membres »', () async {
    final (ProviderContainer container, _FakeTripRepository repo) = await boot(
      fixtureTrip(),
    );
    repo.error = _apiError('FORBIDDEN', status: 403);

    await container.read(tripParticipationProvider(key).notifier).join();

    expect(
      container.read(tripParticipationProvider(key)).failure!.reason,
      TripParticipationFailureReason.notMember,
    );
  });

  test('se désinscrire est un appel unique', () async {
    final (ProviderContainer container, _FakeTripRepository repo) = await boot(
      fixtureTrip(registered: true, participantCount: 4),
    );

    await container.read(tripParticipationProvider(key).notifier).leave();

    expect(repo.leaves, 1);
    expect(repo.joins, 0);
  });

  test('une seconde demande pendant un appel en vol est ignorée', () async {
    final (ProviderContainer container, _FakeTripRepository repo) = await boot(
      fixtureTrip(),
    );
    repo.gate = Completer<void>();

    final Future<void> first = container
        .read(tripParticipationProvider(key).notifier)
        .join();
    await container.read(tripParticipationProvider(key).notifier).join();

    expect(repo.joins, 1, reason: 'pas de file d\'attente, une seule demande');
    repo.gate!.complete();
    await first;
  });

  test('participer à ce à quoi on participe déjà n\'appelle rien', () async {
    final (ProviderContainer container, _FakeTripRepository repo) = await boot(
      fixtureTrip(registered: true),
    );

    await container.read(tripParticipationProvider(key).notifier).join();

    expect(repo.joins, 0, reason: '`registered` fait foi');
  });

  test('un voyage se juge passé sur sa date de fin, pas de départ', () {
    final TripDto ongoing = fixtureTrip(
      dateTime: '2020-08-12T07:00:00Z',
      endDate: '2099-08-18T07:00:00Z',
    );
    expect(ongoing.isPast, isFalse);

    final TripDto done = fixtureTrip(
      dateTime: '2020-08-12T07:00:00Z',
      endDate: '2020-08-18T07:00:00Z',
    );
    expect(done.isPast, isTrue);

    // Sans étape, `endDate` est nul par contrat : le voyage tient en un jour et
    // c'est `dateTime` qui décide.
    final TripDto single = fixtureTrip(
      dateTime: '2020-08-12T07:00:00Z',
      endDate: null,
      stages: <TripStageDto>[],
    );
    expect(single.isPast, isTrue);
  });

  test('les étapes se trient sur stageIndex, pas sur l\'ordre reçu', () {
    final TripDto trip = fixtureTrip(
      stages: <TripStageDto>[
        fixtureStage(index: 3),
        fixtureStage(index: 1),
        fixtureStage(index: 2),
      ],
    );
    expect(
      trip.orderedStages.map((TripStageDto s) => s.stageIndex).toList(),
      <int>[1, 2, 3],
    );
  });

  test('la couleur compte les étapes avec parcours, dans l\'ordre du voyage, '
      'et rien sans parcours (MOB-267)', () {
    final TripDto trip = fixtureTrip(
      stages: <TripStageDto>[
        fixtureStage(index: 3, route: fixtureStageRoute(slug: 'c')),
        fixtureStage(index: 1, route: fixtureStageRoute(slug: 'a')),
        fixtureStage(index: 2),
      ],
    );
    expect(trip.stagePaletteIndexes, <String, int>{'s1': 0, 's3': 1});
  });

  test('deux étapes sur un même parcours ont deux couleurs (MOB-267)', () {
    final TripDto trip = fixtureTrip(
      stages: <TripStageDto>[
        fixtureStage(index: 1, route: fixtureStageRoute()),
        fixtureStage(index: 2, route: fixtureStageRoute()),
      ],
    );
    expect(trip.stagePaletteIndexes, <String, int>{'s1': 0, 's2': 1});
  });

  group('la fiche pendant la relecture (MOB-293)', () {
    /// Tous les états émis à partir de maintenant : l'état final seul
    /// passerait aussi avec un aller-retour entre-temps.
    List<TripParticipationState> record(ProviderContainer container) {
      final List<TripParticipationState> states = <TripParticipationState>[];
      container.listen(
        tripParticipationProvider(key),
        (TripParticipationState? _, TripParticipationState next) =>
            states.add(next),
      );
      return states;
    }

    /// Laisse la relecture, et son nouvel essai, aller à leur terme.
    Future<void> settle(ProviderContainer container) async {
      for (int i = 0; i < 5; i++) {
        await Future<void>.delayed(Duration.zero);
        await container.pump();
      }
    }

    final Map<String, _Gesture> gestures = <String, _Gesture>{
      'participer': (
        from: false,
        to: true,
        run: (TripParticipationController c) => c.join(),
      ),
      'quitter': (
        from: true,
        to: false,
        run: (TripParticipationController c) => c.leave(),
      ),
    };

    gestures.forEach((String name, _Gesture gesture) {
      test('$name : rien ne revient en arrière avant la relecture, qui est '
          'ensuite adoptée', () async {
        final (ProviderContainer container, _FakeTripRepository repo) =
            await boot(fixtureTrip(registered: gesture.from));
        final Completer<void> reading = repo.readGate = Completer<void>();
        repo.serve(fixtureTrip(registered: gesture.to).copyWith(name: 'Relu'));
        final List<TripParticipationState> states = record(container);

        await gesture.run(
          container.read(tripParticipationProvider(key).notifier),
        );
        await settle(container);

        expect(repo.reads, 2, reason: 'la relecture est en vol');
        expect(states, isNotEmpty);
        for (final TripParticipationState state in states) {
          expect(state.trip.value!.registered, gesture.to);
          expect(state.trip.isLoading, isFalse);
        }

        reading.complete();
        await settle(container);
        final TripDto read = container
            .read(tripParticipationProvider(key))
            .trip
            .value!;
        expect(read.name, 'Relu');
        expect(read.registered, gesture.to);
      });
    });

    for (final (String label, Object error) in <(String, Object)>[
      ('hors ligne', _offline()),
      ('500', _apiError('INTERNAL', status: 500)),
    ]) {
      for (final (String retries, Duration? Function(int, Object) retry)
          in <(String, Duration? Function(int, Object))>[
            ('sans nouvel essai', _noRetry),
            ('après un nouvel essai', _retryOnce),
          ]) {
        test(
          'relecture en échec ($label, $retries) : la fiche reste',
          () async {
            final (ProviderContainer container, _FakeTripRepository repo) =
                await boot(fixtureTrip(registered: false), retry: retry);
            repo.readError = error;
            final List<TripParticipationState> states = record(container);

            await container
                .read(tripParticipationProvider(key).notifier)
                .join();
            await settle(container);

            expect(repo.reads, retry(0, error) == null ? 2 : 3);
            expect(container.read(tripDetailProvider(key)).hasError, isTrue);
            for (final TripParticipationState state in states) {
              expect(state.trip.value!.registered, true);
              expect(state.trip.isLoading, isFalse);
              expect(state.trip.hasError, isFalse);
            }
          },
        );
      }
    }

    for (final int status in <int>[403, 404]) {
      test('relecture refusée en $status : c\'est une réponse, elle '
          's\'affiche', () async {
        final (ProviderContainer container, _FakeTripRepository repo) =
            await boot(fixtureTrip(registered: false), retry: _noRetry);
        repo.readError = _apiError('REFUSED', status: status);

        container.invalidate(tripDetailProvider(key));
        await settle(container);

        expect(
          container.read(tripParticipationProvider(key)).trip.error,
          same(repo.readError),
        );
      });
    }

    test('geste et relecture hors ligne : la fiche d\'avant et le bandeau '
        'restent', () async {
      final (ProviderContainer container, _FakeTripRepository repo) =
          await boot(fixtureTrip(registered: false), retry: _retryOnce);
      repo
        ..error = _offline()
        ..readError = _offline();

      await container.read(tripParticipationProvider(key).notifier).join();
      await settle(container);

      final TripParticipationState after = container.read(
        tripParticipationProvider(key),
      );
      expect(repo.reads, 3);
      expect(after.failure, isNotNull);
      expect(after.trip.hasError, isFalse);
      expect(after.trip.isLoading, isFalse);
      expect(after.trip.value!.registered, false);
    });

    test('showReadFailure montre l\'erreur gardée de côté, puis une relecture '
        'réussie ramène la fiche', () async {
      final (ProviderContainer container, _FakeTripRepository repo) =
          await boot(fixtureTrip(), retry: _noRetry);
      final TripParticipationController controller = container.read(
        tripParticipationProvider(key).notifier,
      );
      repo.readError = _offline();
      container.invalidate(tripDetailProvider(key));
      await settle(container);
      expect(
        container.read(tripParticipationProvider(key)).trip.hasError,
        isFalse,
      );

      controller.showReadFailure();
      expect(
        container.read(tripParticipationProvider(key)).trip.hasError,
        isTrue,
      );

      repo.readError = null;
      container.invalidate(tripDetailProvider(key));
      await settle(container);
      final AsyncValue<TripDto> read = container
          .read(tripParticipationProvider(key))
          .trip;
      expect(read.hasError, isFalse);
      expect(read.hasValue, isTrue);
    });

    test('showReadFailure ne touche pas à un appel en vol', () async {
      final (ProviderContainer container, _FakeTripRepository repo) =
          await boot(fixtureTrip(), retry: _noRetry);
      final TripParticipationController controller = container.read(
        tripParticipationProvider(key).notifier,
      );
      repo.readError = _offline();
      container.invalidate(tripDetailProvider(key));
      await settle(container);
      repo.gate = Completer<void>();
      final Future<void> pending = controller.join();

      controller.showReadFailure();

      final TripParticipationState state = container.read(
        tripParticipationProvider(key),
      );
      expect(state.pending, isTrue);
      expect(state.trip.hasError, isFalse);
      expect(state.trip.value!.registered, isTrue);
      repo.gate!.complete();
      await pending;
    });
  });
}
