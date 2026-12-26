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
  ///
  /// [reauthentication] : le ticket de [reauthenticationTicket], qui prouve
  /// que la connexion est postérieure à la demande (docs/LEDGER_*.md API-275).
  Future<OAuthAuthorizationRequestDto> describe(
    OAuthConsentRequest r, {
    String? reauthentication,
  }) => _client.oauthAuthorizationRequest(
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
    reauthentication: reauthentication,
    resource: r.resource == null ? null : <String>[r.resource!],
    responseMode: 'query',
  );

  /// Le ticket d'une demande qui exige une nouvelle connexion, à prendre
  /// **avant** que la personne se connecte ; ouvert sans session
  /// (docs/LEDGER_*.md API-275). Les paramètres sont exactement ceux de
  /// [describe] et [authorize] : le ticket y est lié.
  Future<String> reauthenticationTicket(OAuthConsentRequest r) async {
    final OAuthReauthenticationResponse response = await _client
        .oauthReauthentication(
          body: OAuthReauthenticationRequest(
            clientId: r.clientId,
            redirectUri: r.redirectUri,
            codeChallenge: r.codeChallenge,
            state: r.state,
            scope: r.scope,
            nonce: r.nonce,
            resource: r.resource,
          ),
        );
    return response.ticket;
  }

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
    String? reauthentication,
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
        prompt: request.prompt,
        maxAge: request.maxAge,
        reauthentication: reauthentication,
      ),
    );
    return response.redirectUri;
  }
}
