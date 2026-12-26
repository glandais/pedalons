/// La demande qu'une application externe pose sur `/oauth/authorize` (flux
/// « authorization code » d'OAuth 2.0 avec PKCE, docs/LEDGER_*.md API-199),
/// lue dans la query avant que rien ne s'affiche (docs/LEDGER_*.md API-200).
///
/// **Portage fidèle** de `frontend/src/lib/oauthAuthorize.ts` : mêmes règles,
/// mêmes bornes. Un écart entre les deux ferait afficher par l'app une demande
/// que le site refuse, ou l'inverse — le même lien doit donner le même écran.
/// Le serveur (`OAuthService`) décide en dernier ; ce qui est vérifié ici est
/// seulement ce qui rend la demande utilisable, et ce qui empêche de montrer au
/// membre un nom ou une adresse truqués.
///
/// Les applications sont déclarées (docs/LEDGER_*.md API-201) : le serveur
/// valide le client et l'adresse avant tout affichage ; ce portage ne fait que
/// refuser ce qui ne peut pas être une demande.
class OAuthConsentRequest {
  const OAuthConsentRequest({
    required this.clientId,
    required this.redirectUri,
    required this.codeChallenge,
    this.state,
    this.scope,
    this.nonce,
    this.prompt,
    this.maxAge,
    this.resource,
  });

  final String clientId;
  final String redirectUri;
  final String codeChallenge;
  final String? state;
  final String? scope;
  final String? nonce;

  /// `prompt` et `max_age`, lus tels quels et renvoyés au serveur, qui décide
  /// de leur valeur : `none`, `consent` et `login` sont servis
  /// (docs/LEDGER_*.md API-270, API-275), le reste est refusé sur place.
  final String? prompt;
  final String? maxAge;

  /// La ressource (RFC 8707) à laquelle le jeton d'accès est destiné, une
  /// valeur au plus (docs/LEDGER_*.md API-305).
  final String? resource;

  /// `prompt=none` : rien ne doit être demandé à la personne.
  bool get isSilent => _promptHas(prompt, 'none');

  /// La demande peut exiger une nouvelle connexion (`prompt=login`, `max_age`,
  /// docs/LEDGER_*.md API-275) ; jamais sous `prompt=none`.
  bool get mayRequireSignIn =>
      !isSilent && (_promptHas(prompt, 'login') || maxAge != null);

  /// Le lien [query] s'ouvre **sans session** : l'écran de consentement répond
  /// lui-même (`prompt=none`) ou connecte lui-même (`prompt=login`,
  /// `max_age`), pour une seule connexion (docs/LEDGER_*.md API-270, API-275).
  /// Un paramètre répété : le premier l'emporte, comme [tryParse].
  static bool handlesOwnSignIn(Map<String, List<String>> query) {
    final String? prompt = query['prompt']?.firstOrNull;
    return _promptHas(prompt, 'none') ||
        _promptHas(prompt, 'login') ||
        query['max_age']?.firstOrNull != null;
  }

  static bool _promptHas(String? prompt, String value) =>
      prompt != null && prompt.split(' ').contains(value);

  /// La demande de [query] (`Uri.queryParametersAll`), ou `null` quand elle
  /// est incomplète ou n'est pas une que ce flux sert.
  ///
  /// Un paramètre répété : **le premier** l'emporte, comme
  /// `URLSearchParams.get` du site (`Uri.queryParameters` de Dart garderait le
  /// dernier).
  static OAuthConsentRequest? tryParse(Map<String, List<String>> query) {
    String? first(String name) {
      final List<String>? values = query[name];
      return values == null || values.isEmpty ? null : values.first;
    }

    final String? clientId = first('client_id')?.trim();
    final String? redirectUri = first('redirect_uri')?.trim();
    final String? codeChallenge = first('code_challenge');
    final String? state = first('state');
    final String? scope = first('scope');
    final String? nonce = first('nonce');
    final String? responseMode = first('response_mode');
    final String? prompt = first('prompt');
    final String? maxAge = first('max_age');
    final List<String> resources = query['resource'] ?? const <String>[];
    final String? resource = resources.isEmpty ? null : resources.first;

    if (first('response_type') != 'code' ||
        first('code_challenge_method') != 'S256' ||
        clientId == null ||
        clientId.isEmpty ||
        clientId.length > 255 ||
        _invisible.hasMatch(clientId) ||
        redirectUri == null ||
        redirectUri.isEmpty ||
        !isUsableRedirectUri(redirectUri) ||
        codeChallenge == null ||
        !_codeChallenge.hasMatch(codeChallenge) ||
        (state != null && state.length > 500) ||
        (scope != null && (scope.length > 500 || _invisible.hasMatch(scope))) ||
        (nonce != null && (nonce.length > 500 || _invisible.hasMatch(nonce))) ||
        (prompt != null &&
            (prompt.length > 500 || _invisible.hasMatch(prompt))) ||
        (maxAge != null &&
            (maxAge.length > 500 || _invisible.hasMatch(maxAge))) ||
        (responseMode != null && responseMode != 'query') ||
        resources.length > 1 ||
        (resource != null &&
            (resource.length > 300 || _invisible.hasMatch(resource)))) {
      return null;
    }
    return OAuthConsentRequest(
      clientId: clientId,
      redirectUri: redirectUri,
      codeChallenge: codeChallenge,
      state: state,
      scope: scope,
      nonce: nonce,
      prompt: prompt,
      maxAge: maxAge,
      resource: resource,
    );
  }
}

/// Schémas qu'un navigateur exécute ou lit localement au lieu d'y naviguer.
/// L'app ne les lancerait pas, mais la règle est celle du site.
const Set<String> _forbiddenSchemes = <String>{
  'javascript',
  'data',
  'vbscript',
  'blob',
  'file',
  'about',
};

final RegExp _scheme = RegExp(r'^([a-z][a-z0-9+.-]*):', caseSensitive: false);

/// Caractères de contrôle et de format (sauts de ligne, inversions bidi,
/// largeur nulle) : ce que le membre lit doit être ce qui a été envoyé.
final RegExp _invisible = RegExp(r'[\p{Cc}\p{Cf}]', unicode: true);

/// `https://pedalons.fr@ailleurs.example/` mène ailleurs.
final RegExp _userInfo = RegExp(
  r'^[a-z][a-z0-9+.-]*://[^/?]*@',
  caseSensitive: false,
);

final RegExp _whitespace = RegExp(r'\s');

final RegExp _codeChallenge = RegExp(r'^[A-Za-z0-9_-]{43}$');

/// Une URI absolue sans fragment, d'un schéma vers lequel on navigue.
bool isUsableRedirectUri(String redirectUri) {
  final String? scheme = _scheme.firstMatch(redirectUri)?.group(1);
  return scheme != null &&
      !_forbiddenSchemes.contains(scheme.toLowerCase()) &&
      !redirectUri.contains('#') &&
      !_whitespace.hasMatch(redirectUri) &&
      !_invisible.hasMatch(redirectUri) &&
      !_userInfo.hasMatch(redirectUri) &&
      redirectUri.length <= 2000;
}
