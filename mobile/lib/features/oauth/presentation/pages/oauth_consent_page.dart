import 'dart:async';

import 'package:dio/dio.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../api/generated/export.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/link_launcher.dart';
import '../../../../keys.dart';
import '../../../auth/presentation/pages/login_page.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../data/oauth_repository.dart';
import '../../domain/oauth_consent_request.dart';
import '../widgets/oauth_scope_list.dart';

/// Où en est la réponse du membre.
///
/// [returning] : l'accord n'est pas demandé (décision `ISSUE`, docs/LEDGER_*.md
/// API-270, MOB-248), l'émission est en cours ; [returned] : l'adresse de
/// retour a été confiée au système, sans que la personne ait rien touché.
enum _Step { form, submitting, granted, denied, returning, returned }

/// La nouvelle connexion demandée par l'application (docs/LEDGER_*.md
/// API-275) : le ticket d'abord, le formulaire ensuite.
enum _Reauth { takingTicket, ticketFailed, signingIn }

/// L'écran de consentement OAuth d'une application externe, dans l'app
/// (docs/LEDGER_*.md API-200) — le pendant d'`OAuthAuthorizePage` du site
/// (docs/LEDGER_*.md API-199).
///
/// Une application a envoyé le membre sur `/oauth/authorize?…` ; le lien
/// s'ouvre ici, déjà connecté (hors session, le routeur le met de côté et le
/// rouvre après la connexion, sauf [OAuthConsentRequest.handlesOwnSignIn]). Le membre lit **qui** demande et **où** partira
/// le code, puis autorise ou refuse.
///
/// Les applications sont déclarées (docs/LEDGER_*.md API-201) : le serveur
/// valide le client et l'adresse avant tout affichage, et l'écran montre ce
/// qu'il rend (nom enregistré, adresse retrouvée parmi les déclarées), jamais
/// ce que le lien dit. La demande est lue **une fois** au serveur, gardée dans
/// l'état (pas un `FutureProvider.family` : [OAuthConsentRequest] n'a ni `==`
/// ni `hashCode`, chaque reconstruction la relirait).
///
/// Quatre issues, selon `decision` (docs/LEDGER_*.md API-270, MOB-248), comme
/// le site : `ASK` montre l'écran ; `ISSUE` émet **une fois** sans écran, depuis
/// l'accord mémorisé ; `RETURN_ERROR` ouvre `errorRedirectUri` ; `OFFER_RETURN`
/// propose une carte et **un clic**, jamais d'ouverture seule. Si `ISSUE`
/// reçoit `OAUTH_CONSENT_REQUIRED`, la demande est relue et l'écran s'affiche.
///
/// Nouvelle connexion (`prompt=login`, `max_age`, docs/LEDGER_*.md API-275) :
/// sans session, la page prend un ticket puis montre
/// [LoginPage.reauthentication] — une seule connexion ; avec une session, elle
/// lit d'abord, et n'en fait autant que sur `OAUTH_REAUTHENTICATION_REQUIRED`,
/// à la lecture comme à l'accord. Le ticket vit dans l'état de la page, pris
/// **avant** que le formulaire existe, un neuf à chaque ouverture ; `prompt=none`
/// ne montre jamais de formulaire.
///
/// Trois règles à ne pas défaire :
/// - la `redirect_uri` rendue par le serveur est confiée au système par
///   [openExternally], jamais par `openLink` — qui ramènerait dans l'app une
///   adresse du domaine et avalerait le code ;
/// - l'écran passe à son état final **avant** de lancer l'adresse : revenu
///   dans l'app, le membre ne peut pas émettre un second code ;
/// - un lancement refusé le dit, et « Réessayer » relance la **même** adresse,
///   sans nouvel appel ; jamais de « Copier », l'adresse porte un code.
class OAuthConsentPage extends ConsumerStatefulWidget {
  const OAuthConsentPage({super.key, required this.query});

  /// `Uri.queryParametersAll` du lien.
  final Map<String, List<String>> query;

  @override
  ConsumerState<OAuthConsentPage> createState() => _OAuthConsentPageState();
}

class _OAuthConsentPageState extends ConsumerState<OAuthConsentPage> {
  late final OAuthConsentRequest? _request = OAuthConsentRequest.tryParse(
    widget.query,
  );

  Future<OAuthAuthorizationRequestDto>? _description;

  _Step _step = _Step.form;

  _Reauth? _reauth;
  String? _ticket;

  /// Sous `prompt=none`, l'accord refusé faute de connexion fait relire la
  /// demande **une** fois ; au-delà, l'échec est dit, sans boucle.
  bool _silentReread = false;
  bool _stuck = false;

  bool _authorizeFailed = false;

  /// L'écran est montré quoi que dise `decision` : `ISSUE` a été refusé par le
  /// serveur, une seconde émission sans écran ne doit pas boucler.
  bool _forceAsk = false;

  /// Le code d'erreur du serveur quand « Autoriser » reçoit un client
  /// supprimé ou une adresse retirée entre la lecture et l'accord.
  String? _blockedCode;

  /// L'adresse de retour, une fois la réponse donnée.
  Uri? _exit;
  bool _exitRefused = false;

  @override
  void initState() {
    super.initState();
    final OAuthConsentRequest? request = _request;
    if (request == null) return;
    if (request.mayRequireSignIn && !ref.read(authProvider).isAuthenticated) {
      _reauth = _Reauth.takingTicket;
      unawaited(_takeTicket(request));
    } else {
      _description = _describe(request);
    }
  }

  Future<OAuthAuthorizationRequestDto> _describe(OAuthConsentRequest request) {
    final Future<OAuthAuthorizationRequestDto> next = ref
        .read(oauthRepositoryProvider)
        .describe(request, reauthentication: _ticket);
    // Les réponses d'une lecture remplacée sont ignorées.
    next.then(
      (OAuthAuthorizationRequestDto description) {
        if (next == _description) _onDescribed(description);
      },
      onError: (Object e, StackTrace st) {
        if (mounted &&
            next == _description &&
            !request.isSilent &&
            _needsSignIn(resolveApiError(e, st).code)) {
          _startReauth(request);
        }
      },
    );
    return next;
  }

  void _load() {
    final OAuthConsentRequest? request = _request;
    if (request == null) return;
    final Future<OAuthAuthorizationRequestDto> next = _describe(request);
    setState(() {
      _stuck = false;
      _description = next;
    });
  }

  static bool _needsSignIn(String? code) =>
      code == ErrorCode.oauthReauthenticationRequired.json;

  /// Un ticket neuf, puis le formulaire.
  void _startReauth(OAuthConsentRequest request) {
    setState(() {
      _reauth = _Reauth.takingTicket;
      _step = _Step.form;
    });
    unawaited(_takeTicket(request));
  }

  Future<void> _takeTicket(OAuthConsentRequest request) async {
    _ticket = null;
    String? ticket;
    try {
      ticket = await ref
          .read(oauthRepositoryProvider)
          .reauthenticationTicket(request);
    } catch (_) {
      // Dit à l'écran, « Réessayer ».
    }
    if (!mounted) return;
    setState(() {
      _ticket = ticket;
      _reauth = ticket == null ? _Reauth.ticketFailed : _Reauth.signingIn;
    });
  }

  /// La connexion a eu lieu après le ticket : relire la demande avec lui.
  void _onSignedIn() {
    if (_reauth != _Reauth.signingIn) return;
    _reauth = null;
    _authorizeFailed = false;
    _blockedCode = null;
    _load();
  }

  /// L'accord refusé faute de connexion : le formulaire, ou, sous
  /// `prompt=none`, une relecture (le serveur répond alors `login_required`).
  void _signInAgain(OAuthConsentRequest request) {
    if (!request.isSilent) {
      _startReauth(request);
    } else if (!_silentReread) {
      _silentReread = true;
      setState(() => _step = _Step.form);
      _load();
    } else {
      setState(() {
        _step = _Step.form;
        _stuck = true;
      });
    }
  }

  /// Ce que le serveur dit de faire : `ISSUE` et `RETURN_ERROR` n'attendent
  /// aucun clic, lancés ici une fois par lecture et jamais depuis `build`.
  void _onDescribed(OAuthAuthorizationRequestDto description) {
    final OAuthConsentRequest? request = _request;
    if (!mounted || request == null || _step != _Step.form) return;
    switch (_decision(description)) {
      case OAuthAuthorizeDecision.issue:
        unawaited(_issue(request, description));
      case OAuthAuthorizeDecision.returnError:
        unawaited(_leave(_Step.returned, description.errorRedirectUri!));
      case _:
        break;
    }
  }

  /// La décision effective : une adresse d'erreur absente d'un `RETURN_ERROR`
  /// ou d'un `OFFER_RETURN`, ou une valeur inconnue de cette version, donnent
  /// l'écran — le choix prudent.
  OAuthAuthorizeDecision _decision(OAuthAuthorizationRequestDto description) {
    if (_forceAsk) return OAuthAuthorizeDecision.ask;
    final OAuthAuthorizeDecision decision = OAuthAuthorizeDecision.fromJson(
      description.decision,
    );
    return switch (decision) {
      OAuthAuthorizeDecision.returnError ||
      OAuthAuthorizeDecision.offerReturn =>
        description.errorRedirectUri == null
            ? OAuthAuthorizeDecision.ask
            : decision,
      OAuthAuthorizeDecision.issue => decision,
      _ => OAuthAuthorizeDecision.ask,
    };
  }

  /// `ISSUE` : une seule émission, depuis l'accord mémorisé.
  Future<void> _issue(
    OAuthConsentRequest request,
    OAuthAuthorizationRequestDto description,
  ) async {
    setState(() => _step = _Step.returning);
    final String redirectUri;
    try {
      redirectUri = await ref
          .read(oauthRepositoryProvider)
          .authorize(request, remembered: true, reauthentication: _ticket);
    } catch (e, st) {
      if (!mounted) return;
      final String? code = resolveApiError(e, st).code;
      if (_needsSignIn(code)) {
        _signInAgain(request);
        return;
      }
      final String? errorUri = description.errorRedirectUri;
      if (code == ErrorCode.oauthConsentRequired.json) {
        if (request.isSilent && errorUri != null) {
          await _leave(_Step.returned, errorUri);
          return;
        }
        _forceAsk = true;
        setState(() => _step = _Step.form);
        _load();
        return;
      }
      final bool blocked = _isRejection(code);
      _forceAsk = true;
      setState(() {
        _step = _Step.form;
        _authorizeFailed = !blocked;
        _blockedCode = blocked ? code : null;
      });
      return;
    }
    if (!mounted) return;
    await _leave(_Step.returned, redirectUri);
  }

  Future<void> _authorize(OAuthConsentRequest request) async {
    setState(() {
      _step = _Step.submitting;
      _authorizeFailed = false;
    });
    final String redirectUri;
    try {
      redirectUri = await ref
          .read(oauthRepositoryProvider)
          .authorize(request, reauthentication: _ticket);
    } catch (e, st) {
      if (mounted) {
        final String? code = resolveApiError(e, st).code;
        if (_needsSignIn(code)) {
          _signInAgain(request);
          return;
        }
        final bool blocked = _isRejection(code);
        setState(() {
          _step = _Step.form;
          _authorizeFailed = !blocked;
          _blockedCode = blocked ? code : null;
        });
      }
      return;
    }
    if (!mounted) return;
    await _leave(_Step.granted, redirectUri);
  }

  Future<void> _deny(OAuthAuthorizationRequestDto description) =>
      _leave(_Step.denied, description.denyRedirectUri);

  /// Passe à l'état final, **puis** confie l'adresse de retour au système.
  Future<void> _leave(_Step step, String location) async {
    final Uri? exit = Uri.tryParse(location);
    setState(() {
      _step = step;
      _exit = exit;
      _exitRefused = false;
    });
    await _launchExit();
  }

  Future<void> _launchExit() async {
    final Uri? exit = _exit;
    final bool opened = exit != null && await openExternally(exit);
    if (mounted) setState(() => _exitRefused = !opened);
  }

  void _home() => context.go(Paths.home());

  @override
  Widget build(BuildContext context) {
    final OAuthConsentRequest? request = _request;
    if (request != null && _reauth == _Reauth.signingIn) {
      return LoginPage.reauthentication(
        key: ValueKey<String?>(_ticket),
        onSignedIn: _onSignedIn,
        onGiveUp: _home,
      );
    }
    return PdlScreenScaffold(
      appBar: PdlAppBar(onBack: _home, backSemanticLabel: 'common.back'.tr()),
      body: request == null
          ? _invalid()
          : switch (_reauth) {
              _Reauth.takingTicket || _Reauth.signingIn => _loading(),
              _Reauth.ticketFailed => _retry(
                keys.oauth.reauthFailed,
                keys.oauth.reauthRetryButton,
                () => _startReauth(request),
              ),
              null when _stuck => _retry(
                keys.oauth.loadFailed,
                keys.oauth.loadRetryButton,
                () {
                  _silentReread = false;
                  _load();
                },
              ),
              null => _answer(request),
            },
    );
  }

  Widget _answer(OAuthConsentRequest request) {
    return FutureBuilder<OAuthAuthorizationRequestDto>(
      // Une lecture, un état : rien de la précédente ne reste à l'écran.
      key: ObjectKey(_description),
      future: _description,
      builder: (context, snapshot) {
        if (snapshot.hasError) return _loadError(snapshot.error!);
        final OAuthAuthorizationRequestDto? description = snapshot.data;
        if (description == null) return _loading();
        final String? blocked = _blockedCode;
        if (blocked != null) return _rejected(blocked);
        return switch (_step) {
          _Step.form || _Step.submitting => switch (_decision(description)) {
            // Lancés par `_onDescribed` : l'écran ne passe pas par
            // un instant de demande.
            OAuthAuthorizeDecision.issue ||
            OAuthAuthorizeDecision.returnError => _returning(description),
            OAuthAuthorizeDecision.offerReturn => _offerReturn(description),
            _ => _form(request, description),
          },
          _Step.returning => _returning(description),
          _Step.granted || _Step.denied || _Step.returned => _done(description),
        };
      },
    );
  }

  Widget _retry(Key key, Key buttonKey, VoidCallback onRetry) {
    return PdlEmptyState(
      key: key,
      variant: PdlEmptyVariant.error,
      title: 'oauth.errors.title'.tr(),
      message: 'oauth.errors.loadFailed'.tr(),
      actions: <Widget>[
        PdlButton(
          key: buttonKey,
          label: 'oauth.errors.retry'.tr(),
          onPressed: onRetry,
        ),
      ],
    );
  }

  Widget _loading() {
    return Center(
      key: keys.oauth.loading,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          const CircularProgressIndicator(),
          const SizedBox(height: PdlSpacing.section),
          Text('oauth.loading'.tr(), style: context.pdlText.sub),
        ],
      ),
    );
  }

  /// Un client ou une adresse que le serveur ne connaît pas : dit sur place,
  /// rien n'est envoyé nulle part.
  /// Les refus que `Autoriser` apprend après la lecture : dits sur place.
  static bool _isRejection(String? code) =>
      code == ErrorCode.oauthClientUnknown.json ||
      code == ErrorCode.oauthRedirectUriNotRegistered.json ||
      code == ErrorCode.oauthClientMetadataInvalid.json ||
      code == ErrorCode.oauthClientMetadataRateLimited.json;

  Widget _rejected(String code) {
    if (code == ErrorCode.oauthClientMetadataInvalid.json) {
      return PdlEmptyState(
        key: keys.oauth.metadataInvalid,
        variant: PdlEmptyVariant.notFound,
        icon: PdlIcons.devices,
        title: 'oauth.errors.metadataInvalidTitle'.tr(),
        message: 'oauth.errors.metadataInvalid'.tr(),
      );
    }
    if (code == ErrorCode.oauthClientMetadataRateLimited.json) {
      return PdlEmptyState(
        key: keys.oauth.metadataRateLimited,
        variant: PdlEmptyVariant.notFound,
        icon: PdlIcons.devices,
        title: 'oauth.errors.title'.tr(),
        message: 'oauth.errors.metadataRateLimited'.tr(),
      );
    }
    final bool unknown = code == ErrorCode.oauthClientUnknown.json;
    return PdlEmptyState(
      key: unknown ? keys.oauth.unknownClient : keys.oauth.unregisteredRedirect,
      variant: PdlEmptyVariant.notFound,
      icon: PdlIcons.devices,
      title: unknown
          ? 'oauth.errors.unknownClientTitle'.tr()
          : 'oauth.errors.unregisteredRedirectTitle'.tr(),
      message: unknown
          ? 'oauth.errors.unknownClient'.tr()
          : 'oauth.errors.unregisteredRedirect'.tr(),
    );
  }

  Widget _loadError(Object error) {
    final ApiError resolved = resolveApiError(error);
    final String? code = resolved.code;
    if (_isRejection(code)) {
      return _rejected(code!);
    }
    if (code == ErrorCode.oauthScopeInvalid.json) {
      return PdlEmptyState(
        key: keys.oauth.scopeInvalid,
        variant: PdlEmptyVariant.notFound,
        icon: PdlIcons.devices,
        title: 'oauth.errors.scopeInvalidTitle'.tr(),
        message: 'oauth.errors.scopeInvalid'.tr(),
      );
    }
    if (code == ErrorCode.oauthTargetInvalid.json) {
      return PdlEmptyState(
        key: keys.oauth.targetInvalid,
        variant: PdlEmptyVariant.notFound,
        icon: PdlIcons.devices,
        title: 'oauth.errors.targetInvalidTitle'.tr(),
        message: 'oauth.errors.targetInvalid'.tr(),
      );
    }
    if (code == ErrorCode.oauthRequestUnsupported.json) {
      return PdlEmptyState(
        key: keys.oauth.requestUnsupported,
        variant: PdlEmptyVariant.notFound,
        icon: PdlIcons.devices,
        title: 'oauth.errors.requestUnsupportedTitle'.tr(),
        message: 'oauth.errors.requestUnsupported'.tr(),
      );
    }
    // La reconnexion demandée : le ticket se prend, le formulaire suit.
    if (_needsSignIn(code) && !(_request?.isSilent ?? true)) return _loading();
    if (error is DioException && error.response?.statusCode == 400) {
      return _invalid();
    }
    return _retry(keys.oauth.loadFailed, keys.oauth.loadRetryButton, _load);
  }

  Widget _invalid() {
    return PdlEmptyState(
      key: keys.oauth.invalid,
      variant: PdlEmptyVariant.notFound,
      icon: PdlIcons.devices,
      title: 'oauth.errors.title'.tr(),
      message: 'oauth.errors.invalidRequest'.tr(),
    );
  }

  Widget _form(
    OAuthConsentRequest request,
    OAuthAuthorizationRequestDto description,
  ) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool submitting = _step == _Step.submitting;
    final String name = ref.watch(
      authProvider.select((s) => s.user?.displayName ?? ''),
    );

    return ListView(
      key: keys.oauth.consent,
      padding: const EdgeInsets.all(PdlSpacing.section),
      children: <Widget>[
        Icon(PdlIcons.devices, size: 48, color: c.primary),
        const SizedBox(height: PdlSpacing.section),
        Text(
          'oauth.confirm.title'.tr(),
          style: t.screenTitle,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        // Le texte normal, pas atténué : c'est la phrase à lire avant
        // d'autoriser (docs/LEDGER_*.md SEC-2).
        Text(
          'oauth.confirm.question'.tr(
            namedArgs: <String, String>{
              'application': description.applicationName,
              'name': name,
            },
          ),
          key: keys.oauth.question,
          style: t.body,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.badgeGap),
        Text.rich(
          TextSpan(
            children: <InlineSpan>[
              TextSpan(text: 'oauth.confirm.clientId'.tr()),
              const TextSpan(text: ' '),
              TextSpan(text: description.clientId, style: t.mono),
            ],
          ),
          key: keys.oauth.clientId,
          style: t.sub.copyWith(color: c.textDimmed),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.section),
        if (description.redirectHost != null) ...<Widget>[
          Text(
            'oauth.confirm.redirectHost'.tr(
              namedArgs: <String, String>{'host': description.redirectHost!},
            ),
            key: keys.oauth.redirectHost,
            style: t.sub,
          ),
          const SizedBox(height: PdlSpacing.badgeGap),
        ],
        if (description.redirectKind !=
            OAuthRedirectKind.https.json) ...<Widget>[
          Text(
            'oauth.confirm.localApp'.tr(),
            key: keys.oauth.localApp,
            style: t.sub,
          ),
          const SizedBox(height: PdlSpacing.badgeGap),
        ],
        Text(
          'oauth.confirm.scopesIntro'.tr(
            namedArgs: <String, String>{
              'application': description.applicationName,
            },
          ),
          style: t.body,
        ),
        OAuthScopeList(
          scopes: description.scopes,
          newScopes: description.newScopes,
        ),
        const SizedBox(height: PdlSpacing.badgeGap),
        Text(
          'oauth.confirm.limits'.tr(),
          key: keys.oauth.limits,
          style: t.sub.copyWith(color: c.textDimmed),
        ),
        const SizedBox(height: PdlSpacing.badgeGap),
        Text(
          description.remembersConsent
              ? 'oauth.confirm.rememberHttps'.tr()
              : description.clientKind == 'METADATA_DOCUMENT'
              ? 'oauth.confirm.rememberUnregistered'.tr()
              : 'oauth.confirm.rememberLocal'.tr(),
          key: keys.oauth.remember,
          style: t.sub.copyWith(color: c.textDimmed),
        ),
        const SizedBox(height: PdlSpacing.section),
        Text(
          'oauth.confirm.redirect'.tr(),
          style: t.sub.copyWith(color: c.textDimmed),
        ),
        const SizedBox(height: PdlSpacing.badgeGap),
        SelectableText(
          description.redirectUri,
          key: keys.oauth.redirectUri,
          style: t.mono,
        ),
        const SizedBox(height: PdlSpacing.section),
        PdlBanner(
          key: keys.oauth.unverified,
          tone: PdlBannerTone.warn,
          message: switch (description.clientKind) {
            'BUILTIN' => 'oauth.confirm.builtin'.tr(),
            'METADATA_DOCUMENT' => 'oauth.confirm.metadataDocument'.tr(
              namedArgs: <String, String>{'host': description.clientHost ?? ''},
            ),
            _ => 'oauth.confirm.unverified'.tr(),
          },
        ),
        if (description.clientKind == 'METADATA_DOCUMENT' &&
            description.clientHost != null &&
            description.redirectHost != null &&
            description.clientHost != description.redirectHost) ...<Widget>[
          const SizedBox(height: PdlSpacing.badgeGap),
          PdlBanner(
            key: keys.oauth.hostsDiffer,
            tone: PdlBannerTone.danger,
            message: 'oauth.confirm.hostsDiffer'.tr(
              namedArgs: <String, String>{
                'clientHost': description.clientHost!,
                'redirectHost': description.redirectHost!,
              },
            ),
          ),
        ],
        const SizedBox(height: PdlSpacing.section),
        if (_authorizeFailed) ...<Widget>[
          PdlBanner(
            key: keys.oauth.authorizeError,
            tone: PdlBannerTone.danger,
            message: 'oauth.errors.authorizationFailed'.tr(),
          ),
          const SizedBox(height: PdlSpacing.chipGap),
        ],
        PdlButton(
          key: keys.oauth.authorizeButton,
          label: 'oauth.confirm.authorize'.tr(),
          icon: PdlIcons.check,
          fullWidth: true,
          loading: submitting,
          onPressed: submitting ? null : () => unawaited(_authorize(request)),
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        PdlButton(
          key: keys.oauth.denyButton,
          label: 'oauth.confirm.deny'.tr(),
          icon: PdlIcons.close,
          variant: PdlButtonVariant.outline,
          fullWidth: true,
          onPressed: submitting ? null : () => unawaited(_deny(description)),
        ),
      ],
    );
  }

  /// Le retour sans écran en cours : l'accord est mémorisé, rien à lire.
  Widget _returning(OAuthAuthorizationRequestDto description) {
    return Center(
      key: keys.oauth.returning,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          const CircularProgressIndicator(),
          const SizedBox(height: PdlSpacing.section),
          Text(
            'oauth.returning.title'.tr(
              namedArgs: <String, String>{
                'application': description.applicationName,
              },
            ),
            style: context.pdlText.sub,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  /// `prompt=none` : l'application a demandé à vérifier la connexion sans rien
  /// afficher. Jamais de navigation seule — une page qui s'ouvre sur une
  /// adresse d'application sans un geste serait une redirection ouverte ; un
  /// clic, et le serveur n'a rien accordé.
  Widget _offerReturn(OAuthAuthorizationRequestDto description) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final String target = description.errorRedirectUri!;
    return ListView(
      key: keys.oauth.offerReturn,
      padding: const EdgeInsets.all(PdlSpacing.section),
      children: <Widget>[
        Icon(PdlIcons.devices, size: 48, color: c.primary),
        const SizedBox(height: PdlSpacing.section),
        Text(
          'oauth.offerReturn.title'.tr(),
          style: t.screenTitle,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        Text(
          'oauth.offerReturn.text'.tr(
            namedArgs: <String, String>{
              'application': description.applicationName,
            },
          ),
          style: t.body,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.badgeGap),
        Text(
          'oauth.offerReturn.address'.tr(),
          style: t.sub.copyWith(color: c.textDimmed),
        ),
        SelectableText(_originOf(target), style: t.mono),
        const SizedBox(height: PdlSpacing.section),
        PdlBanner(
          tone: PdlBannerTone.warn,
          message: 'oauth.confirm.unverified'.tr(),
        ),
        const SizedBox(height: PdlSpacing.section),
        PdlButton(
          key: keys.oauth.offerReturnButton,
          label: 'oauth.offerReturn.button'.tr(
            namedArgs: <String, String>{
              'application': description.applicationName,
            },
          ),
          fullWidth: true,
          onPressed: () => unawaited(_leave(_Step.returned, target)),
        ),
      ],
    );
  }

  /// L'hôte de l'adresse de retour (schéma et autorité), sans son chemin ni
  /// sa query — qui portent `state`.
  static String _originOf(String location) {
    final Uri? uri = Uri.tryParse(location);
    if (uri == null || uri.host.isEmpty) return location;
    return '${uri.scheme}://${uri.authority}';
  }

  Widget _done(OAuthAuthorizationRequestDto description) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool returned = _step == _Step.returned;
    final bool granted = _step == _Step.granted || returned;

    return ListView(
      key: returned
          ? keys.oauth.returning
          : (granted ? keys.oauth.granted : keys.oauth.denied),
      padding: const EdgeInsets.all(PdlSpacing.section),
      children: <Widget>[
        Icon(
          granted ? PdlIcons.checkCircle : PdlIcons.block,
          size: 48,
          color: granted ? c.primary : c.textDimmed,
        ),
        const SizedBox(height: PdlSpacing.section),
        Text(
          returned
              ? 'oauth.returning.title'.tr(
                  namedArgs: <String, String>{
                    'application': description.applicationName,
                  },
                )
              : granted
              ? 'oauth.granted.title'.tr(
                  namedArgs: <String, String>{
                    'application': description.applicationName,
                  },
                )
              : 'oauth.denied.title'.tr(),
          style: t.screenTitle,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        Text(
          returned
              ? 'oauth.returning.body'.tr()
              : granted
              ? 'oauth.granted.body'.tr()
              : 'oauth.denied.body'.tr(),
          style: t.sub.copyWith(color: c.textDimmed),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.section),
        if (_exitRefused) ...<Widget>[
          PdlBanner(
            key: keys.oauth.cannotOpen,
            tone: PdlBannerTone.danger,
            message: 'oauth.errors.cannotOpen'.tr(),
            action: PdlButton(
              key: keys.oauth.retryButton,
              label: 'oauth.errors.retry'.tr(),
              variant: PdlButtonVariant.text,
              size: PdlButtonSize.sm,
              onPressed: () => unawaited(_launchExit()),
            ),
          ),
          const SizedBox(height: PdlSpacing.section),
        ],
        PdlButton(
          key: keys.oauth.homeButton,
          label: 'oauth.backHome'.tr(),
          variant: PdlButtonVariant.outline,
          fullWidth: true,
          onPressed: _home,
        ),
      ],
    );
  }
}
