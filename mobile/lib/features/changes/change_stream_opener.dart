import 'dart:async';

import 'package:dio/dio.dart';

import '../../api/interceptors/client_log_interceptor.dart';
import 'change_stream_service.dart';
import 'sse_parser.dart';

const String kChangeStreamPath = '/api/me/changes';

/// Le serveur envoie un battement toutes les 25 s : un silence de 60 s sur le
/// corps est une connexion morte, qu'on rouvre. Le délai est posé sur le flux
/// d'octets lui-même.
const Duration kChangeStreamReadTimeout = Duration(seconds: 60);

/// L'attente avant de réessayer un canal refusé (403) ou absent (404).
const Duration kChangeStreamUnavailableDelay = Duration(minutes: 10);

/// L'attente des en-têtes, à la place du `receiveTimeout` de `dioProvider`.
const Duration kChangeStreamHeadersTimeout = Duration(seconds: 30);

/// Le flux de changements sur [dio] — celui de `dioProvider`, donc avec le
/// jeton de l'app, et l'`AuthInterceptor` qui le rafraîchit sur un 401 et
/// rejoue la requête (les options portent `ResponseType.stream`, le rejeu
/// aussi).
///
/// `receiveTimeout` est coupé pour cette requête (ledger `MOB-235`) : dio
/// l'applique aussi **entre deux morceaux** d'un corps `ResponseType.stream`
/// (`handleResponseStream`), et les 30 s de `dioProvider` coupaient le flux
/// dès qu'un battement de 25 s arrivait avec 5 s de retard. L'attente des
/// en-têtes garde sa limite, posée ici sur un jeton propre à l'ouverture.
Future<Stream<SseEvent>> openChangeStream(
  Dio dio,
  CancelToken cancel, {
  Duration headersTimeout = kChangeStreamHeadersTimeout,
  Duration readTimeout = kChangeStreamReadTimeout,
}) async {
  final CancelToken request = CancelToken();
  unawaited(
    cancel.whenCancel.then((DioException e) {
      if (!request.isCancelled) request.cancel(e.error ?? 'stopped');
    }),
  );
  final Timer headers = Timer(headersTimeout, () {
    if (!request.isCancelled) request.cancel('headers timeout');
  });
  try {
    final Response<ResponseBody> response = await dio.get<ResponseBody>(
      kChangeStreamPath,
      cancelToken: request,
      options: Options(
        responseType: ResponseType.stream,
        receiveTimeout: Duration.zero,
        headers: <String, Object>{'Accept': 'text/event-stream'},
        extra: <String, Object>{
          kQuietStatuses: const <int>{401, 403, 404},
        },
      ),
    );
    headers.cancel();
    // `Stream.timeout` repart à chaque morceau reçu ; au bout du silence il
    // émet une `TimeoutException`, le service annule l'abonnement (le socket
    // se ferme) et rouvre.
    return parseSse(response.data!.stream.timeout(readTimeout));
  } on DioException catch (e) {
    final int? status = e.response?.statusCode;
    if (status == 503) {
      throw ChangeStreamBusy(
        _retryAfter(e.response?.headers.value('retry-after')),
      );
    }
    // Un serveur sans le canal (plus ancien que l'app) ou qui le refuse : on
    // ne revient pas toutes les 30 s (ledger `MOB-240`).
    if (status == 403 || status == 404) {
      throw const ChangeStreamBusy(kChangeStreamUnavailableDelay);
    }
    rethrow;
  } finally {
    headers.cancel();
  }
}

Duration _retryAfter(String? header) {
  final int? seconds = int.tryParse(header?.trim() ?? '');
  if (seconds == null || seconds < 1) return const Duration(seconds: 30);
  return Duration(seconds: seconds > 300 ? 300 : seconds);
}
