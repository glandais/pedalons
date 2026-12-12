import 'common.dart';

/// Web counterpart: none yet — the site's `OAuthAuthorizePage` is only rendered by
/// `routes-render.e2e.ts` (docs/LEDGER_*.md API-200).
///
/// An external application's `/oauth/authorize?…` link, opened in the app by a signed-in member:
/// the screen names the application and the account and shows the whole return address; « Refuser »
/// grants nothing, « Autoriser » grants access. The return address here has a scheme no
/// application handles, so the system refuses to open it and the app stays in front: the screen
/// says « Accès accordé » with the banner of the failed launch and « Réessayer » — Patrol could
/// not follow a real third-party application anyway.
void main() {
  testApp(
    'An OAuth consent link: denied once, then authorized, the app staying on its final state',
    ($, modules, apiClients) async {
      final member = await apiClients.backend.newUser('OAuth member');
      const client = 'Appli de recette';
      const redirect = 'pedalons-e2e-nowhere://callback?from=patrol';
      String link(String state) => Uri(
        path: Paths.oauthAuthorize(),
        queryParameters: <String, String>{
          'response_type': 'code',
          'client_id': client,
          'redirect_uri': redirect,
          'state': state,
          'code_challenge': 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
          'code_challenge_method': 'S256',
        },
      ).toString();

      await openAppSignedIn($, member);

      await openLink($, link('first'));
      await modules.oauthConsent.waitUntilAsked();
      expect(modules.oauthConsent.question, contains(client));
      expect(modules.oauthConsent.redirectUri, redirect);
      await modules.oauthConsent.deny();
      await modules.oauthConsent.waitUntilDenied();
      expect(modules.oauthConsent.showsForm, isFalse);

      await openLink($, link('second'));
      await modules.oauthConsent.waitUntilAsked();
      await modules.oauthConsent.authorize();
      await modules.oauthConsent.waitUntilGranted();
      await modules.oauthConsent.waitUntilCannotOpen();
      expect(modules.oauthConsent.showsForm, isFalse);
    },
  );

  testApp('An OAuth link without its PKCE challenge shows no request', (
    $,
    modules,
    apiClients,
  ) async {
    final member = await apiClients.backend.newUser('OAuth invalid');
    await openAppSignedIn($, member);
    await openLink(
      $,
      Uri(
        path: Paths.oauthAuthorize(),
        queryParameters: <String, String>{
          'response_type': 'code',
          'client_id': 'Appli de recette',
          'redirect_uri': 'https://example.test/callback',
          'state': 'x',
        },
      ).toString(),
    );
    await modules.oauthConsent.waitUntilInvalid();
    expect(modules.oauthConsent.showsForm, isFalse);
  });
}
