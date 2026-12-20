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

  /// Lit la demande au serveur avant de la montrer : nom enregistré, adresse
  /// retrouvée parmi les adresses déclarées, où mène « Refuser »
  /// (docs/LEDGER_*.md API-201).
  Future<OAuthAuthorizationRequestDto> describe(OAuthConsentRequest r) =>
      _client.oauthAuthorizationRequest(
        responseType: 'code',
        clientId: r.clientId,
        redirectUri: r.redirectUri,
        codeChallenge: r.codeChallenge,
        codeChallengeMethod: 'S256',
        state: r.state,
        scope: r.scope,
        nonce: r.nonce,
        prompt: r.prompt,
        maxAge: r.maxAge,
        resource: r.resource == null ? null : <String>[r.resource!],
        responseMode: 'query',
      );

  /// Accorde la demande au nom de la personne connectée : le serveur émet un
  /// code à usage unique et rend la `redirect_uri` qui le porte, où envoyer
  /// le membre. Le même corps que le site (`OAuthAuthorizePage`).
  ///
  /// [remembered] : approuver sans écran, depuis l'accord déjà mémorisé
  /// (décision `ISSUE`) ; le serveur le vérifie et répond
  /// `OAUTH_CONSENT_REQUIRED` sinon (docs/LEDGER_*.md API-270, MOB-248).
  Future<String> authorize(
    OAuthConsentRequest request, {
    bool remembered = false,
  }) async {
    final OAuthAuthorizeResponse response = await _client.oauthAuthorize(
      body: OAuthAuthorizeRequest(
        clientId: request.clientId,
        redirectUri: request.redirectUri,
        codeChallenge: request.codeChallenge,
        codeChallengeMethod: 'S256',
        state: request.state,
        scope: request.scope,
        nonce: request.nonce,
        resource: request.resource,
        confirmed: true,
        remembered: remembered ? true : null,
      ),
    );
    return response.redirectUri;
  }
}
