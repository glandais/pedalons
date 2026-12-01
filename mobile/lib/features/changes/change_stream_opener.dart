import 'package:dio/dio.dart';

import 'change_stream_service.dart';
import 'sse_parser.dart';

const String kChangeStreamPath = '/api/me/changes';

/// Le serveur envoie un battement toutes les 25 s : un silence de 60 s sur le
/// corps est une connexion morte, qu'on rouvre. (`receiveTimeout` de dio ne
/// couvre que l'attente des en-têtes, jamais la lecture du corps : le délai
/// est posé sur le flux d'octets lui-même.)
const Duration kChangeStreamReadTimeout = Duration(seconds: 60);

/// Le flux de changements sur [dio] — celui de `dioProvider`, donc avec le
/// jeton de l'app, et l'`AuthInterceptor` qui le rafraîchit sur un 401 et
/// rejoue la requête (les options portent `ResponseType.stream`, le rejeu
/// aussi).
Future<Stream<SseEvent>> openChangeStream(Dio dio, CancelToken cancel) async {
  try {
    final Response<ResponseBody> response = await dio.get<ResponseBody>(
      kChangeStreamPath,
      cancelToken: cancel,
      options: Options(
        responseType: ResponseType.stream,
        headers: <String, Object>{'Accept': 'text/event-stream'},
      ),
    );
    // `Stream.timeout` repart à chaque morceau reçu ; au bout du silence il
    // émet une `TimeoutException`, le service annule l'abonnement (le socket
    // se ferme) et rouvre.
    return parseSse(response.data!.stream.timeout(kChangeStreamReadTimeout));
  } on DioException catch (e) {
    if (e.response?.statusCode == 503) {
      throw ChangeStreamBusy(
        _retryAfter(e.response?.headers.value('retry-after')),
      );
    }
    rethrow;
  }
}

Duration _retryAfter(String? header) {
  final int? seconds = int.tryParse(header?.trim() ?? '');
  if (seconds == null || seconds < 1) return const Duration(seconds: 30);
  return Duration(seconds: seconds > 300 ? 300 : seconds);
}
