import 'package:dio/dio.dart';

import '../../core/logging/app_log.dart';
import '../../core/logging/client_error.dart';

/// Note au journal de l'app chaque requête échouée : méthode, chemin **sans
/// query string**, statut, code métier — `GET /api/rides/x → 404 NOT_FOUND`.
///
/// Jamais un corps ni un en-tête : le journal part tel quel dans un rapport.
///
/// Les échecs des endpoints de rapport (`/api/feedback…`) ne sont pas notés :
/// un rapport qui échoue ferait entrer son échec dans le rapport suivant, qui
/// échouerait à son tour pour la même raison.
///
/// Une requête peut taire certains statuts par `extra[kQuietStatuses]` (un
/// `Set<int>`) : le canal de changements tait le 401 que l'`AuthInterceptor`
/// rafraîchit à chaque expiration du jeton, et le 403/404 d'un serveur qui ne
/// l'a pas encore (ledger `MOB-240`).
///
/// Nommé pour ne pas se confondre avec le `LogInterceptor` de Dio, qui, lui,
/// imprime corps et en-têtes.
const String kQuietStatuses = 'pdlQuietStatuses';

class ClientLogInterceptor extends Interceptor {
  ClientLogInterceptor([AppLog? log]) : _log = log;

  final AppLog? _log;

  AppLog get _target => _log ?? AppLog.instance;

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    final int? status = err.response?.statusCode;
    final Object? quiet = err.requestOptions.extra[kQuietStatuses];
    final bool silenced = quiet is Set<int> && quiet.contains(status);
    if (err.type != DioExceptionType.cancel &&
        !silenced &&
        !isFeedbackPath(err.requestOptions.uri.path)) {
      _target.add(
        status != null && status < 500 ? AppLogLevel.warn : AppLogLevel.error,
        'http',
        describeDioException(err),
      );
    }
    handler.next(err);
  }
}

/// `/api/feedback` et `/api/feedback/errors`, quel que soit le préfixe de
/// l'URL de base.
bool isFeedbackPath(String path) =>
    path.endsWith('/api/feedback') || path.contains('/api/feedback/');
