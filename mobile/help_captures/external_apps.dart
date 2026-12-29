import 'capture.dart';

const String _redirect = 'https://tableau.example.com/callback';

/// Any challenge will do: the code is never exchanged.
const String _challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

/// The app's captures of « Applications externes » (`external-apps`): the consent screen, with what
/// is asked beyond an earlier consent, then the application in « Appareils et services ».
Future<void> externalApps(HelpCapture capture) async {
  final backend = capture.backend;
  final name = capture.language == 'fr' ? 'Tableau du club' : 'Club dashboard';
  final julien = await capture.signIn('julien');
  // Declared once, by this scenario or the site's, and found by its name afterwards.
  final Json declared = await backend.get(
    julien,
    '/api/users/me/oauth-clients',
  );
  final known = (declared['items'] as List).cast<Json>().where(
    (Json client) => client['name'] == name,
  );
  final client = known.isEmpty
      ? await backend.declareOAuthClient(julien, name, [_redirect])
      : known.first['clientId'] as String;

  final viewer = await capture.signIn('viewer');
  Future<void> forget() => backend.status(
    viewer,
    'DELETE',
    '/api/users/me/authorized-applications/$client',
  );
  Future<void> authorize(String scope) =>
      backend.post(viewer, '/api/oauth/authorize', {
        'clientId': client,
        'redirectUri': _redirect,
        'codeChallenge': _challenge,
        'codeChallengeMethod': 'S256',
        'state': 'aide',
        'scope': scope,
        'confirmed': true,
      });
  const asked = 'openid profile read participate';

  await forget();
  await authorize('openid read');
  await capture.open(viewer, consentLink(client, _redirect, asked));
  await capture.modules.oauthConsent.waitUntilAsked();
  // From its top: who asks, and what. « Autoriser » is further down than a screen holds.
  await capture.shot('external-apps-consent');

  await authorize(asked);
  await capture.open(viewer, Paths.profileDevices());
  await capture.modules.profileSettings.waitUntilApplicationIsListed(client);
  await capture.bringClear(keys.profile.revokeAuthorizedApp(client));
  await capture.shot(
    'external-apps-authorized',
    highlight: [find.byKey(keys.profile.revokeAuthorizedApp(client))],
  );
  await forget();
}

/// The link by which [client] asks for [scope].
String consentLink(String client, String redirect, String scope) => Uri(
  path: Paths.oauthAuthorize(),
  queryParameters: <String, String>{
    'response_type': 'code',
    'client_id': client,
    'redirect_uri': redirect,
    'code_challenge': _challenge,
    'code_challenge_method': 'S256',
    'state': 'aide',
    'scope': scope,
  },
).toString();
