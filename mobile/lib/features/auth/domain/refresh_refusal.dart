import 'package:dio/dio.dart';

import '../../../api/generated/export.dart';
import '../../../core/logging/client_error.dart';

/// Vrai quand l'échec d'un rafraîchissement dit que la session est **finie** :
/// un 401, un 403, ou le 400 `SESSION_EXPIRED` que le serveur répond à une
/// session expirée tant que la purge de la nuit ne l'a pas supprimée.
///
/// Tout le reste — un autre 400, un 429, un 5xx, une coupure réseau — ne dit
/// rien de la session : elle reste, le prochain essai réussira
/// (docs/LEDGER_*.md MOB-247, MOB-297). Même tri que `isSessionOver` du site
/// (`frontend/src/lib/axiosInstance.ts`).
bool isRefreshRefused(Object error) {
  if (error is! DioException) return false;
  return switch (error.response?.statusCode) {
    401 || 403 => true,
    400 => backendErrorCode(error) == ErrorCode.sessionExpired.json,
    _ => false,
  };
}
