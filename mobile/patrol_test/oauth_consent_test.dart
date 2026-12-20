import 'package:pedalons/api/generated/export.dart' show OAuthScope;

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
///
/// Scopes (docs/LEDGER_*.md API-270, MOB-248): `scope` is required, the screen lists what is asked —
/// `read` is added to `openid participate` by the ladder, so three rows. This client's return
/// address has a private scheme, so nothing is remembered: a second identical authorization
/// shows the screen again. The profile then lists the application, and « Retirer l'accès »
/// removes it. Issuing without a screen (an `https` return address) is covered by the unit tests
/// and the web e2e: opening an `https` URL would leave the app under Patrol.
///
/// Applications are declared (docs/LEDGER_*.md API-201): the test declares one through the API
/// first, with a dotted reversed-domain scheme no installed application handles, and the screen
/// shows the registered name, never what the link says. An unknown `client_id` stops in place.
void main() {
  testApp(
    'An OAuth consent link: denied once, then authorized, the app staying on its final state',
    ($, modules, apiClients) async {
      final owner = await apiClients.backend.newUser('OAuth owner');
      final member = await apiClients.backend.newUser('OAuth member');
      const appName = 'Appli de recette';
      const redirect = 'org.example.pedalons-e2e-nowhere:/callback?from=patrol';
      final client = await apiClients.backend.declareOAuthClient(
        owner,
        appName,
        [redirect],
      );
      String link(String state, {String scope = 'openid read participate'}) =>
          Uri(
            path: Paths.oauthAuthorize(),
            queryParameters: <String, String>{
              'response_type': 'code',
              'client_id': client,
              'redirect_uri': redirect,
              'state': state,
              'scope': scope,
              'code_challenge': 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
              'code_challenge_method': 'S256',
            },
          ).toString();

      await openAppSignedIn($, member);

      await openLink($, link('first'));
      await modules.oauthConsent.waitUntilAsked();
      expect(modules.oauthConsent.question, contains(appName));
      expect(modules.oauthConsent.question, isNot(contains(client)));
      expect(modules.oauthConsent.question, isNot(contains('OAuth owner')));
      expect(await modules.oauthConsent.readRedirectUri(), redirect);
      // `participate` closes under the ladder: `read` is added, three rows in all.
      expect(modules.oauthConsent.scopeRows, 3);
      expect(modules.oauthConsent.listsScope(OAuthScope.openid), isTrue);
      expect(modules.oauthConsent.listsScope(OAuthScope.read), isTrue);
      expect(modules.oauthConsent.listsScope(OAuthScope.participate), isTrue);
      expect(modules.oauthConsent.listsScope(OAuthScope.content), isFalse);
      await modules.oauthConsent.deny();
      await modules.oauthConsent.waitUntilDenied();
      expect(modules.oauthConsent.showsForm, isFalse);

      await openLink($, link('second'));
      await modules.oauthConsent.waitUntilAsked();
      await modules.oauthConsent.authorize();
      await modules.oauthConsent.waitUntilGranted();
      await modules.oauthConsent.waitUntilCannotOpen();
      expect(modules.oauthConsent.showsForm, isFalse);

      // A private scheme is never remembered: the same request asks again.
      await openLink($, link('third'));
      await modules.oauthConsent.waitUntilAsked();
      expect(modules.oauthConsent.scopeRows, 3);

      // The profile lists the application; withdrawing its access removes it. The consent screen
      // is full screen, without the tab bar: the devices page is reached by its link.
      await openLink($, Paths.profileDevices());
      await modules.profileSettings.waitUntilApplicationIsListed(client);
      await modules.profileSettings.revokeApplication(client);
      await modules.profileSettings.waitUntilApplicationIsGone(client);
    },
  );

  testApp(
    'The built-in « Pédalons MCP » client asks in place, on its loopback address',
    ($, modules, apiClients) async {
      final member = await apiClients.backend.newUser('OAuth builtin');
      await openAppSignedIn($, member);
      const redirect = 'http://127.0.0.1:49152/callback';
      await openLink(
        $,
        Uri(
          path: Paths.oauthAuthorize(),
          queryParameters: <String, String>{
            'response_type': 'code',
            'client_id': 'pedalons:mcp',
            'redirect_uri': redirect,
            'state': 'x',
            'scope': 'openid read',
            'code_challenge': 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
            'code_challenge_method': 'S256',
          },
        ).toString(),
      );
      await modules.oauthConsent.waitUntilAsked();
      expect(modules.oauthConsent.question, contains('Pédalons MCP'));
      expect(await modules.oauthConsent.readRedirectUri(), redirect);
      // No « Refuser » here: the return address is a local one that would leave the app under Patrol.
    },
  );

  testApp('An OAuth link for an unknown application is refused in place', (
    $,
    modules,
    apiClients,
  ) async {
    final member = await apiClients.backend.newUser('OAuth unknown');
    await openAppSignedIn($, member);
    await openLink(
      $,
      Uri(
        path: Paths.oauthAuthorize(),
        queryParameters: <String, String>{
          'response_type': 'code',
          'client_id': 'pdl_${'0' * 32}',
          'redirect_uri': 'org.example.pedalons-e2e-nowhere:/callback',
          'scope': 'openid',
          'state': 'x',
          'code_challenge': 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
          'code_challenge_method': 'S256',
        },
      ).toString(),
    );
    await modules.oauthConsent.waitUntilUnknownClient();
    expect(modules.oauthConsent.showsForm, isFalse);
  });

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
