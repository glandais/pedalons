import 'dart:async';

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
/// Rien n'enregistre l'application ni ne garantit sa `redirect_uri` : un
/// membre qui appuie sur un bouton, devant un écran qui montre les deux, est
/// le seul contrôle. D'où l'adresse affichée **entière**.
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

  _Step _step = _Step.form;
  bool _authorizeFailed = false;

  /// L'adresse de retour, une fois la réponse donnée.
  Uri? _exit;
  bool _exitRefused = false;

  Future<void> _authorize(OAuthConsentRequest request) async {
    setState(() {
      _step = _Step.submitting;
      _authorizeFailed = false;
    });
    final String redirectUri;
    try {
      redirectUri = await ref.read(oauthRepositoryProvider).authorize(request);
    } catch (_) {
      if (mounted) {
        setState(() {
          _step = _Step.form;
          _authorizeFailed = true;
        });
      }
      return;
    }
    if (!mounted) return;
    await _leave(_Step.granted, redirectUri);
  }

  Future<void> _deny(OAuthConsentRequest request) =>
      _leave(_Step.denied, request.deniedRedirect());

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
          : switch (_step) {
              _Step.form || _Step.submitting => _form(request),
              _Step.granted || _Step.denied => _done(request),
            },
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

  Widget _form(OAuthConsentRequest request) {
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
              'application': request.clientId,
              'name': name,
            },
          ),
          key: keys.oauth.question,
          style: t.body,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.section),
        Text(
          'oauth.confirm.redirect'.tr(),
          style: t.sub.copyWith(color: c.textDimmed),
        ),
        const SizedBox(height: PdlSpacing.badgeGap),
        SelectableText(
          request.redirectUri,
          key: keys.oauth.redirectUri,
          style: t.mono,
        ),
        const SizedBox(height: PdlSpacing.section),
        PdlBanner(
          tone: PdlBannerTone.warn,
          message: 'oauth.confirm.warning'.tr(),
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
          onPressed: submitting ? null : () => unawaited(_deny(request)),
        ),
      ],
    );
  }

  Widget _done(OAuthConsentRequest request) {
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
                  namedArgs: <String, String>{'application': request.clientId},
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
