import 'dart:async';

import 'package:dio/dio.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../config/paths.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../api/generated/export.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/link_launcher.dart';
import '../../../../keys.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../data/oauth_repository.dart';
import '../../domain/oauth_consent_request.dart';

/// Où en est la réponse du membre.
enum _Step { form, submitting, granted, denied }

/// L'écran de consentement OAuth d'une application externe, dans l'app
/// (docs/LEDGER_*.md API-200) — le pendant d'`OAuthAuthorizePage` du site
/// (docs/LEDGER_*.md API-199).
///
/// Une application a envoyé le membre sur `/oauth/authorize?…` ; le lien
/// s'ouvre ici, déjà connecté (hors session, le routeur le met de côté et le
/// rouvre après la connexion). Le membre lit **qui** demande et **où** partira
/// le code, puis autorise ou refuse.
///
/// Les applications sont déclarées (docs/LEDGER_*.md API-201) : le serveur
/// valide le client et l'adresse avant tout affichage, et l'écran montre ce
/// qu'il rend (nom enregistré, adresse retrouvée parmi les déclarées), jamais
/// ce que le lien dit. La demande est lue **une fois** au serveur, gardée dans
/// l'état (pas un `FutureProvider.family` : [OAuthConsentRequest] n'a ni `==`
/// ni `hashCode`, chaque reconstruction la relirait).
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
  bool _authorizeFailed = false;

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
    if (request != null) {
      _description = ref.read(oauthRepositoryProvider).describe(request)
        ..ignore();
    }
  }

  void _load() {
    final OAuthConsentRequest? request = _request;
    if (request == null) return;
    final Future<OAuthAuthorizationRequestDto> next =
        ref.read(oauthRepositoryProvider).describe(request)..ignore();
    setState(() {
      _description = next;
    });
  }

  Future<void> _authorize(OAuthConsentRequest request) async {
    setState(() {
      _step = _Step.submitting;
      _authorizeFailed = false;
    });
    final String redirectUri;
    try {
      redirectUri = await ref.read(oauthRepositoryProvider).authorize(request);
    } catch (e, st) {
      if (mounted) {
        final String? code = resolveApiError(e, st).code;
        final bool blocked =
            code == ErrorCode.oauthClientUnknown.json ||
            code == ErrorCode.oauthRedirectUriNotRegistered.json;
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
    return PdlScreenScaffold(
      appBar: PdlAppBar(onBack: _home, backSemanticLabel: 'common.back'.tr()),
      body: request == null
          ? _invalid()
          : FutureBuilder<OAuthAuthorizationRequestDto>(
              future: _description,
              builder: (context, snapshot) {
                if (snapshot.hasError) return _loadError(snapshot.error!);
                final OAuthAuthorizationRequestDto? description = snapshot.data;
                if (description == null) return _loading();
                final String? blocked = _blockedCode;
                if (blocked != null) return _rejected(blocked);
                return switch (_step) {
                  _Step.form || _Step.submitting => _form(request, description),
                  _Step.granted || _Step.denied => _done(description),
                };
              },
            ),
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
  Widget _rejected(String code) {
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
    if (code == ErrorCode.oauthClientUnknown.json ||
        code == ErrorCode.oauthRedirectUriNotRegistered.json) {
      return _rejected(code!);
    }
    if (error is DioException && error.response?.statusCode == 400) {
      return _invalid();
    }
    return PdlEmptyState(
      key: keys.oauth.loadFailed,
      variant: PdlEmptyVariant.error,
      title: 'oauth.errors.title'.tr(),
      message: 'oauth.errors.loadFailed'.tr(),
      actions: <Widget>[
        PdlButton(
          key: keys.oauth.loadRetryButton,
          label: 'oauth.errors.retry'.tr(),
          onPressed: _load,
        ),
      ],
    );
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
          message:
              '${'oauth.confirm.unverified'.tr()} ${'oauth.confirm.warning'.tr()}',
        ),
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

  Widget _done(OAuthAuthorizationRequestDto description) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool granted = _step == _Step.granted;

    return ListView(
      key: granted ? keys.oauth.granted : keys.oauth.denied,
      padding: const EdgeInsets.all(PdlSpacing.section),
      children: <Widget>[
        Icon(
          granted ? PdlIcons.checkCircle : PdlIcons.block,
          size: 48,
          color: granted ? c.primary : c.textDimmed,
        ),
        const SizedBox(height: PdlSpacing.section),
        Text(
          granted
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
          granted ? 'oauth.granted.body'.tr() : 'oauth.denied.body'.tr(),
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
