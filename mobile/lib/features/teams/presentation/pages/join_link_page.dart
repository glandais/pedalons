import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../config/router.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../keys.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../auth/providers/pending_sign_in_link.dart';
import '../../data/invitations_repository.dart';
import '../../domain/team_member_limit.dart';
import '../../providers/membership_scoped_content.dart';
import '../../providers/team_providers.dart';

/// Ce que montre un lien d'invitation d'équipe. Par jeton **et** par personne
/// connectée : `teamSlug` dépend de qui lit, l'aperçu est donc relu après la
/// connexion.
final joinLinkPreviewProvider = FutureProvider.autoDispose
    .family<InviteLinkPreviewDto, ({String token, String? userId})>(
      (ref, args) =>
          ref.watch(invitationsRepositoryProvider).previewLink(args.token),
    );

/// Où mène le lien d'invitation d'une équipe (`/join?token=…`),
/// docs/LEDGER_*.md API-340 — le pendant du `JoinByLinkPage` du site.
///
/// Ouvrir le lien n'inscrit personne : il faut le bouton « Rejoindre
/// l'équipe ». Hors session, la page garde le lien dans [PendingSignInLink], et
/// la connexion, comme l'activation d'un compte créé entre-temps, y ramène. Un
/// lien inconnu, expiré ou révoqué se lit de la même façon, sans rien dire de
/// l'équipe. Le jeton ne part jamais au journal.
class JoinLinkPage extends ConsumerStatefulWidget {
  const JoinLinkPage({super.key, required this.token});

  final String? token;

  @override
  ConsumerState<JoinLinkPage> createState() => _JoinLinkPageState();
}

class _JoinLinkPageState extends ConsumerState<JoinLinkPage> {
  bool _joining = false;

  /// Le refus du dernier « Rejoindre ».
  ApiError? _joinError;

  /// La limite que porte un refus d'équipe complète.
  int? _limit;

  Future<void> _join() async {
    if (_joining) return;
    setState(() {
      _joining = true;
      _joinError = null;
      _limit = null;
    });
    try {
      final MemberDto member = await ref
          .read(invitationsRepositoryProvider)
          .joinByLink(widget.token!);
      if (!mounted) return;
      // Jamais libérée : une équipe publique déjà ouverte garderait la fiche
      // d'avant, sans rôle et avec « Rejoindre ».
      ref.invalidate(teamDetailProvider(member.team.slug));
      ref.invalidate(myTeamsProvider);
      invalidateMembershipScopedContent((p) => ref.invalidate(p));
      openWithHierarchy(ref.read(routerProvider), Paths.team(member.team.slug));
    } catch (error, stackTrace) {
      if (!mounted) return;
      setState(() {
        _joinError = resolveApiError(error, stackTrace);
        _limit = memberLimitOf(error);
        _joining = false;
      });
    }
  }

  void _signIn() {
    ref.read(pendingSignInLinkProvider).location =
        '${Paths.teamJoin()}?token=${widget.token}';
    context.go(Paths.login());
  }

  /// La déconnexion efface le lien en attente : il n'est posé qu'après.
  Future<void> _switchAccount() async {
    setState(() => _joining = true);
    await ref.read(authProvider.notifier).logout();
    if (!mounted) return;
    setState(() {
      _joining = false;
      _joinError = null;
    });
    _signIn();
  }

  void _leave() => context.go(Paths.home());

  @override
  Widget build(BuildContext context) {
    return PdlScreenScaffold(
      appBar: PdlAppBar(onBack: _leave, backSemanticLabel: 'common.back'.tr()),
      body: _body(),
    );
  }

  Widget _body() {
    final String? token = widget.token;
    if (token == null || token.isEmpty) return _unavailable();
    final (bool signedIn, String? userId) = ref.watch(
      authProvider.select((s) => (s.isAuthenticated, s.user?.id)),
    );
    final preview = joinLinkPreviewProvider((token: token, userId: userId));
    return ref
        .watch(preview)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, stackTrace) {
            final ApiError resolved = resolveApiError(error, stackTrace);
            if (resolved.code == 'TEAM_INVITE_INVALID') return _unavailable();
            // Une panne ne dit jamais que le lien est mort.
            return _state(
              key: keys.joinLink.loadError,
              variant: PdlEmptyVariant.error,
              title: 'common.loadError'.tr(),
              message: resolved.code == 'TEAM_INVITE_LINK_RATE_LIMITED'
                  ? resolved.message
                  : 'invitations.link.loadError'.tr(),
              action: PdlButton(
                key: keys.joinLink.retryButton,
                label: 'common.retry'.tr(),
                onPressed: () => ref.invalidate(preview),
              ),
            );
          },
          data: (InviteLinkPreviewDto link) => _ready(link, signedIn),
        );
  }

  Widget _state({
    required Key key,
    required PdlEmptyVariant variant,
    required String title,
    required String message,
    Widget? action,
  }) {
    return PdlEmptyState(
      key: key,
      variant: variant,
      icon: PdlIcons.invitation,
      title: title,
      message: message,
      actions: <Widget>[
        action ??
            PdlButton(
              label: 'invitations.page.backHome'.tr(),
              variant: PdlButtonVariant.outline,
              onPressed: _leave,
            ),
      ],
    );
  }

  Widget _unavailable() => _state(
    key: keys.joinLink.unavailable,
    variant: PdlEmptyVariant.notFound,
    title: 'invitations.link.unavailableTitle'.tr(),
    message: 'invitations.link.unavailableBody'.tr(),
  );

  Widget _ready(InviteLinkPreviewDto link, bool signedIn) {
    final ApiError? error = _joinError;
    if (error?.code == 'TEAM_INVITE_INVALID') return _unavailable();
    final int? limit = _limit;
    if (error?.code == 'TEAM_MEMBER_LIMIT_REACHED' && limit != null) {
      return _state(
        key: keys.joinLink.teamFull,
        variant: PdlEmptyVariant.empty,
        title: 'invitations.link.teamFullTitle'.tr(),
        message: 'invitations.link.teamFullBody'.tr(
          namedArgs: <String, String>{'team': link.teamName, 'limit': '$limit'},
        ),
      );
    }

    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    return ListView(
      padding: const EdgeInsets.all(PdlSpacing.section),
      children: <Widget>[
        Icon(PdlIcons.invitation, size: 48, color: c.primary),
        const SizedBox(height: PdlSpacing.section),
        Text(
          'invitations.link.title'.tr(
            namedArgs: <String, String>{'team': link.teamName},
          ),
          key: keys.joinLink.title,
          style: t.screenTitle,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        Text(
          'invitations.link.body'.tr(),
          style: t.sub.copyWith(color: c.textDimmed),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: PdlSpacing.section),
        ..._actions(link, signedIn),
      ],
    );
  }

  List<Widget> _actions(InviteLinkPreviewDto link, bool signedIn) {
    final String? slug = link.teamSlug;
    if (slug != null) {
      return <Widget>[
        PdlBanner(
          key: keys.joinLink.alreadyMember,
          tone: PdlBannerTone.info,
          message: 'invitations.page.alreadyMember'.tr(
            namedArgs: <String, String>{'team': link.teamName},
          ),
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        PdlButton(
          label: 'invitations.page.goToTeam'.tr(),
          fullWidth: true,
          onPressed: () =>
              openWithHierarchy(ref.read(routerProvider), Paths.team(slug)),
        ),
      ];
    }
    if (!signedIn) {
      return <Widget>[
        Text('invitations.link.signInPrompt'.tr(), textAlign: TextAlign.center),
        const SizedBox(height: PdlSpacing.chipGap),
        PdlButton(
          key: keys.joinLink.signInButton,
          label: 'invitations.page.signIn'.tr(),
          fullWidth: true,
          onPressed: _signIn,
        ),
      ];
    }
    final ApiError? error = _joinError;
    return <Widget>[
      if (error != null) ...<Widget>[
        PdlBanner(
          key: keys.joinLink.joinError,
          tone: PdlBannerTone.danger,
          message: error.message,
        ),
        const SizedBox(height: PdlSpacing.chipGap),
      ],
      PdlButton(
        key: keys.joinLink.joinButton,
        label: 'invitations.page.join'.tr(),
        fullWidth: true,
        loading: _joining,
        onPressed: _joining ? null : _join,
      ),
      const SizedBox(height: PdlSpacing.chipGap),
      PdlButton(
        key: keys.joinLink.switchAccountButton,
        label: 'invitations.page.switchAccount'.tr(),
        variant: PdlButtonVariant.text,
        fullWidth: true,
        onPressed: _joining ? null : () => unawaited(_switchAccount()),
      ),
    ];
  }
}
