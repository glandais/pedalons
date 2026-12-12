import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';
import '../domain/oauth_consent_request.dart';

final oauthRepositoryProvider = Provider<OAuthRepository>((ref) {
  return OAuthRepository(ref.watch(apiClientProvider).oAuth);
});

/// Le consentement OAuth donné depuis l'app (docs/LEDGER_*.md API-200).
class OAuthRepository {
  OAuthRepository(this._client);

  final OAuthClient _client;

  /// Accorde la demande au nom de la personne connectée : le serveur émet un
  /// code à usage unique et rend la `redirect_uri` qui le porte, où envoyer
  /// le membre. Le même corps que le site (`OAuthAuthorizePage`).
  Future<String> authorize(OAuthConsentRequest request) async {
    final OAuthAuthorizeResponse response = await _client.oauthAuthorize(
      body: OAuthAuthorizeRequest(
        clientId: request.clientId,
        redirectUri: request.redirectUri,
        codeChallenge: request.codeChallenge,
        codeChallengeMethod: 'S256',
        state: request.state,
        confirmed: true,
      ),
    );
    return response.redirectUri;
  }
}
