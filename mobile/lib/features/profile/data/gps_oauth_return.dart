import '../../../api/generated/export.dart';
import '../../../config/paths.dart';
import 'profile_repository.dart';

/// Le schéma que le serveur emploie pour rouvrir l'app. Il est déclaré dans
/// `AndroidManifest.xml` et `Info.plist`, et écrit par `GpsAppReturn.java`.
const String appLinkScheme = 'pedalons';

/// Vrai pour un lien `pedalons://`. Ce n'est jamais une page : `_DeepLinkHandler`
/// l'écarte du routeur.
bool isAppSchemeUri(Uri uri) => uri.scheme == appLinkScheme;

/// Le retour de l'autorisation d'un service GPS (docs/LEDGER_*.md SEC-47) :
/// `pedalons://gps/callback?service=…&returnTo=…`, puis `code` et `state`, ou
/// `error`.
///
/// Le navigateur du téléphone ne partage rien avec l'app : le serveur ne peut
/// pas savoir que la personne qui vient d'autoriser est celle qui a lancé la
/// connexion. Il rend donc le code à l'app, qui termine avec sa session, et
/// refuse un autre compte que celui du départ.
class GpsOAuthReturn {
  const GpsOAuthReturn({
    required this.service,
    required this.returnTo,
    this.code,
    this.state,
    this.error,
  });

  final GpsServiceType service;
  final GpsConnectReturn returnTo;
  final String? code;
  final String? state;

  /// La clé d'erreur du serveur, `access_denied` pour un refus.
  final String? error;

  /// `null` si [uri] n'est pas ce retour, ou nomme un service inconnu.
  static GpsOAuthReturn? parse(Uri uri) {
    if (!isAppSchemeUri(uri) || uri.host != 'gps' || uri.path != '/callback') {
      return null;
    }
    final Map<String, String> query = uri.queryParameters;
    final GpsServiceType service = GpsServiceType.fromJson(
      query['service'] ?? '',
    );
    if (service == GpsServiceType.$unknown) return null;
    return GpsOAuthReturn(
      service: service,
      returnTo: GpsConnectReturn.fromJson(query['returnTo'] ?? ''),
      code: query['code'],
      state: query['state'],
      error: query['error'],
    );
  }

  /// Termine la connexion. Rend `null` si elle est faite, sinon la clé
  /// d'erreur, celles du retour sur le site (`gps_error`).
  Future<String?> complete(ProfileRepository repository) async {
    if (error != null) return error;
    final String? code = this.code;
    final String? state = this.state;
    if (code == null || state == null) return 'missing_params';
    try {
      await repository.completeGpsConnection(service, code: code, state: state);
      return null;
    } catch (_) {
      return 'connection_failed';
    }
  }

  /// La page qui a lancé la connexion, avec son issue.
  String location(String? errorKey) {
    final String page = returnTo == GpsConnectReturn.deviceKaroo
        ? Paths.deviceVerifyKaroo()
        : Paths.profileDevices();
    final Map<String, String> query = errorKey == null
        ? <String, String>{'gps_connected': service.json!.toLowerCase()}
        : <String, String>{'gps_error': errorKey};
    return Uri(path: page, queryParameters: query).toString();
  }
}
