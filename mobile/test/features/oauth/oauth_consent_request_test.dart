import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/oauth/domain/oauth_consent_request.dart';

/// Le miroir de `frontend/src/lib/oauthAuthorize.test.ts` (docs/LEDGER_*.md
/// API-200) : le même lien doit donner le même écran sur le site et dans
/// l'app. Plus ce que Dart change : un paramètre répété, et les bornes.
const String _challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

Map<String, List<String>> _query([Map<String, String?> overrides = const {}]) {
  final Map<String, String> params = <String, String>{
    'response_type': 'code',
    'client_id': 'Mon appli',
    'redirect_uri': 'https://app.example.org/callback',
    'code_challenge': _challenge,
    'code_challenge_method': 'S256',
    'state': 'abc',
  };
  overrides.forEach((String key, String? value) {
    if (value == null) {
      params.remove(key);
    } else {
      params[key] = value;
    }
  });
  return <String, List<String>>{
    for (final MapEntry<String, String> e in params.entries)
      e.key: <String>[e.value],
  };
}

void main() {
  group('tryParse', () {
    test('lit une demande complète', () {
      final OAuthConsentRequest? request = OAuthConsentRequest.tryParse(
        _query(),
      );
      expect(request, isNotNull);
      expect(request!.clientId, 'Mon appli');
      expect(request.redirectUri, 'https://app.example.org/callback');
      expect(request.codeChallenge, _challenge);
      expect(request.state, 'abc');
    });

    test('accepte une demande sans state', () {
      expect(
        OAuthConsentRequest.tryParse(_query({'state': null}))?.state,
        isNull,
      );
    });

    test('lit la vraie query d\'un lien, encodage compris', () {
      final Uri link = Uri.parse(
        'https://pedalons.fr/oauth/authorize?response_type=code'
        '&client_id=Mon%20appli&redirect_uri=myapp%3A%2F%2Fcb%3Fa%3D1'
        '&code_challenge=$_challenge&code_challenge_method=S256&state=a+b',
      );
      final OAuthConsentRequest? request = OAuthConsentRequest.tryParse(
        link.queryParametersAll,
      );
      expect(request?.clientId, 'Mon appli');
      expect(request?.redirectUri, 'myapp://cb?a=1');
      expect(request?.state, 'a b');
    });

    test('un paramètre répété : le premier l\'emporte, comme le site', () {
      final Map<String, List<String>> query = _query()
        ..['client_id'] = <String>['Première', 'Seconde']
        ..['redirect_uri'] = <String>[
          'https://app.example.org/callback',
          'https://ailleurs.example/vol',
        ];
      final OAuthConsentRequest? request = OAuthConsentRequest.tryParse(query);
      expect(request?.clientId, 'Première');
      expect(request?.redirectUri, 'https://app.example.org/callback');
    });

    test('retire les blancs autour du nom et de l\'adresse', () {
      final OAuthConsentRequest? request = OAuthConsentRequest.tryParse(
        _query({'client_id': '  Mon appli ', 'redirect_uri': ' myapp://cb '}),
      );
      expect(request?.clientId, 'Mon appli');
      expect(request?.redirectUri, 'myapp://cb');
    });

    test('bornes : nom de 255, state de 500 passent ; 256 et 501 non', () {
      expect(
        OAuthConsentRequest.tryParse(_query({'client_id': 'a' * 255})),
        isNotNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'client_id': 'a' * 256})),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'state': 's' * 500})),
        isNotNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'state': 's' * 501})),
        isNull,
      );
    });

    final Map<String, Map<String, String?>> refused =
        <String, Map<String, String?>>{
          'un autre type de réponse': {'response_type': 'token'},
          'sans client': {'client_id': null},
          'un client blanc': {'client_id': '  '},
          'un nom avec une inversion bidi': {'client_id': 'app\u202Egpj.exe'},
          'sans adresse de retour': {'redirect_uri': null},
          'une adresse de retour inutilisable': {
            'redirect_uri': 'javascript:alert(1)',
          },
          'sans challenge': {'code_challenge': null},
          'un challenge qui n\'est pas un SHA-256': {'code_challenge': 'short'},
          'un challenge de 44 caractères': {'code_challenge': '${_challenge}A'},
          'un challenge « plain »': {'code_challenge_method': 'plain'},
          'sans méthode de challenge': {'code_challenge_method': null},
        };
    refused.forEach((String label, Map<String, String?> overrides) {
      test('refuse $label', () {
        expect(OAuthConsentRequest.tryParse(_query(overrides)), isNull);
      });
    });

    test('refuse une query vide', () {
      expect(OAuthConsentRequest.tryParse(const {}), isNull);
    });
  });

  group('isUsableRedirectUri', () {
    for (final String uri in <String>[
      'https://app.example.org/callback',
      'http://localhost:8765/cb?x=1',
      'myapp://callback',
      'com.example.app:/oauth',
    ]) {
      test('accepte $uri', () => expect(isUsableRedirectUri(uri), isTrue));
    }

    for (final String uri in <String>[
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'data:text/html,x',
      'vbscript:x',
      'blob:https://x/y',
      'file:///etc/passwd',
      'about:blank',
      '/relative',
      '//host/path',
      'https://app.example.org/cb#fragment',
      'https://app.example.org/a b',
      'https://app.example.org/a\tb',
      'https://pedalons.fr@elsewhere.example/cb',
      'https://app.example.org/\u202Ecb',
      'https://app.example.org/\u200Bcb',
    ]) {
      test('refuse ${Uri.encodeFull(uri)}', () {
        expect(isUsableRedirectUri(uri), isFalse);
      });
    }

    test('bornes : 2000 caractères passent, 2001 non', () {
      const String base = 'https://app.example.org/';
      expect(isUsableRedirectUri(base + 'a' * (2000 - base.length)), isTrue);
      expect(isUsableRedirectUri(base + 'a' * (2001 - base.length)), isFalse);
    });
  });

  group('scope, nonce, response_mode', () {
    test('les lit tels quels', () {
      final OAuthConsentRequest? request = OAuthConsentRequest.tryParse(
        _query({
          'scope': 'openid email',
          'nonce': 'n-0S6',
          'response_mode': 'query',
        }),
      );
      expect(request?.scope, 'openid email');
      expect(request?.nonce, 'n-0S6');
    });

    test('absents : null', () {
      final OAuthConsentRequest? request = OAuthConsentRequest.tryParse(
        _query(),
      );
      expect(request?.scope, isNull);
      expect(request?.nonce, isNull);
    });

    test('bornes : 500 passent, 501 non', () {
      expect(
        OAuthConsentRequest.tryParse(_query({'nonce': 'n' * 500})),
        isNotNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'nonce': 'n' * 501})),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'scope': 's' * 501})),
        isNull,
      );
    });

    test('refuse un caractère invisible', () {
      expect(
        OAuthConsentRequest.tryParse(_query({'scope': 'openid\u202Eemail'})),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'nonce': 'a\u200Bb'})),
        isNull,
      );
    });

    test('response_mode autre que query : refusée', () {
      expect(
        OAuthConsentRequest.tryParse(_query({'response_mode': 'fragment'})),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'response_mode': 'form_post'})),
        isNull,
      );
    });

    test('prompt et max_age : lus tels quels, le serveur décide', () {
      final OAuthConsentRequest? request = OAuthConsentRequest.tryParse(
        _query({'prompt': 'none', 'max_age': '0'}),
      );
      expect(request!.prompt, 'none');
      expect(request.maxAge, '0');
      // Une valeur que le serveur refusera (`login`) n'est pas écartée ici.
      expect(
        OAuthConsentRequest.tryParse(_query({'prompt': 'login'}))!.prompt,
        'login',
      );
      expect(OAuthConsentRequest.tryParse(_query())!.prompt, isNull);
      expect(OAuthConsentRequest.tryParse(_query())!.maxAge, isNull);
    });

    test('resource : une valeur lue, deux refusées, bornes', () {
      expect(OAuthConsentRequest.tryParse(_query())!.resource, isNull);
      final Map<String, List<String>> one = _query()
        ..['resource'] = <String>['https://mcp.example/mcp'];
      expect(
        OAuthConsentRequest.tryParse(one)!.resource,
        'https://mcp.example/mcp',
      );
      final Map<String, List<String>> two = _query()
        ..['resource'] = <String>['https://a.example', 'https://b.example'];
      expect(OAuthConsentRequest.tryParse(two), isNull);
      expect(
        OAuthConsentRequest.tryParse(
          _query()..['resource'] = <String>['r' * 301],
        ),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(
          _query()..['resource'] = <String>['a\u202Eb'],
        ),
        isNull,
      );
    });

    test('prompt et max_age : bornes et caractère invisible', () {
      expect(
        OAuthConsentRequest.tryParse(_query({'prompt': 'p' * 500})),
        isNotNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'prompt': 'p' * 501})),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'prompt': 'no\u200Bne'})),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'max_age': '1' * 501})),
        isNull,
      );
      expect(
        OAuthConsentRequest.tryParse(_query({'max_age': '1\u202E0'})),
        isNull,
      );
    });
  });
}
