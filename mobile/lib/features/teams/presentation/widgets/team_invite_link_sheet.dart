import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/share_link.dart';
import '../../../../keys.dart';
import '../../../profile/presentation/widgets/confirm_sheet.dart';
import '../../data/team_invitations_repository.dart';
import '../../providers/team_invitations_provider.dart';

/// Les durées proposées, en jours ; le serveur accepte 1 à 90.
const List<int> kInviteLinkDurations = <int>[7, 30, 90];

/// La feuille « Lien d'invitation » de la gestion des membres
/// (docs/LEDGER_*.md API-340) : un seul lien par équipe, à coller dans la
/// messagerie du club.
Future<void> showTeamInviteLinkSheet(BuildContext context, String teamSlug) {
  return PdlSheet.show<void>(
    context: context,
    builder: (BuildContext _) => TeamInviteLinkSheet(teamSlug: teamSlug),
  );
}

class TeamInviteLinkSheet extends ConsumerStatefulWidget {
  const TeamInviteLinkSheet({super.key, required this.teamSlug});

  final String teamSlug;

  @override
  ConsumerState<TeamInviteLinkSheet> createState() =>
      _TeamInviteLinkSheetState();
}

class _TeamInviteLinkSheetState extends ConsumerState<TeamInviteLinkSheet> {
  int _days = 30;
  bool _writing = false;
  String? _error;

  /// « Lien copié »… : dans la feuille, un `SnackBar` resterait derrière elle.
  String? _notice;

  String get _slug => widget.teamSlug;

  /// Une écriture puis la relecture du lien ; rien d'autre ne part entre-temps.
  Future<void> _write(
    Future<void> Function(TeamInvitationsRepository repository) action,
    String done,
  ) async {
    if (_writing) return;
    setState(() {
      _writing = true;
      _error = null;
      _notice = null;
    });
    final ProviderContainer container = ProviderScope.containerOf(
      context,
      listen: false,
    );
    try {
      await action(ref.read(teamInvitationsRepositoryProvider));
      container.invalidate(teamInviteLinkProvider(_slug));
      if (!mounted) return;
      await ref.read(teamInviteLinkProvider(_slug).future);
      if (mounted) setState(() => _notice = done);
    } catch (error, stackTrace) {
      if (mounted) {
        setState(() => _error = getErrorMessage(error, stackTrace));
      }
    } finally {
      if (mounted) setState(() => _writing = false);
    }
  }

  Future<void> _create() => _write(
    (repository) => repository.createLink(_slug, validityDays: _days),
    'teams.adminMembers.link.created'.tr(),
  );

  Future<void> _renew() async {
    final bool confirmed = await confirmDestructive(
      context,
      title: 'teams.adminMembers.link.renew'.tr(),
      message: 'teams.adminMembers.link.renewConfirm'.tr(),
      confirmLabel: 'teams.adminMembers.link.renew'.tr(),
      cancelLabel: 'teams.adminMembers.link.keep'.tr(),
    );
    if (confirmed && mounted) await _create();
  }

  Future<void> _revoke() async {
    final bool confirmed = await confirmDestructive(
      context,
      title: 'teams.adminMembers.link.revoke'.tr(),
      message: 'teams.adminMembers.link.revokeConfirm'.tr(),
      confirmLabel: 'teams.adminMembers.link.revoke'.tr(),
      cancelLabel: 'teams.adminMembers.link.keep'.tr(),
    );
    if (!confirmed || !mounted) return;
    await _write(
      (repository) => repository.revokeLink(_slug),
      'teams.adminMembers.link.revoked'.tr(),
    );
  }

  Future<void> _copy(String url) async {
    await Clipboard.setData(ClipboardData(text: url));
    if (!mounted) return;
    setState(() => _notice = 'teams.adminMembers.link.copied'.tr());
  }

  /// L'adresse est celle **du serveur** (le domaine de l'équipe), pas un lien
  /// reconstruit par `shareAppLink`.
  Future<void> _share(BuildContext buttonContext, String url) async {
    await SharePlus.instance.share(
      ShareParams(
        uri: Uri.parse(url),
        title: 'teams.adminMembers.link.open'.tr(),
        sharePositionOrigin: shareOriginOf(buttonContext),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final PdlTypography t = context.pdlText;
    final AsyncValue<TeamInviteLinkDto> link = ref.watch(
      teamInviteLinkProvider(_slug),
    );
    return PdlSheet(
      key: keys.teamAdminMembers.inviteLinkSheet,
      title: 'teams.adminMembers.link.open'.tr(),
      bodyPadding: EdgeInsets.zero,
      footer: const SafeArea(top: false, child: SizedBox(height: 8)),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(
          PdlSpacing.section,
          PdlSpacing.chipGap,
          PdlSpacing.section,
          PdlSpacing.section,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text('teams.adminMembers.link.intro'.tr(), style: t.sub),
            const SizedBox(height: PdlSpacing.chipGap),
            PdlBanner(
              tone: PdlBannerTone.warn,
              message: 'teams.adminMembers.link.warning'.tr(),
            ),
            const SizedBox(height: PdlSpacing.section),
            if (_error != null) ...<Widget>[
              PdlBanner(
                key: keys.teamAdminMembers.inviteLinkError,
                tone: PdlBannerTone.danger,
                icon: PdlIcons.error,
                message: _error!,
                onDismiss: () => setState(() => _error = null),
                dismissSemanticLabel: 'common.close'.tr(),
              ),
              const SizedBox(height: PdlSpacing.section),
            ],
            if (_notice != null) ...<Widget>[
              PdlBanner(
                key: keys.teamAdminMembers.inviteLinkNotice,
                tone: PdlBannerTone.info,
                message: _notice!,
              ),
              const SizedBox(height: PdlSpacing.section),
            ],
            ...link.when(
              loading: () => const <Widget>[
                Center(child: CircularProgressIndicator.adaptive()),
              ],
              error: (error, stackTrace) => <Widget>[
                PdlBanner(
                  tone: PdlBannerTone.danger,
                  icon: PdlIcons.error,
                  message: getErrorMessage(error, stackTrace),
                ),
                const SizedBox(height: PdlSpacing.chipGap),
                PdlButton(
                  label: 'common.retry'.tr(),
                  variant: PdlButtonVariant.outline,
                  fullWidth: true,
                  onPressed: () =>
                      ref.invalidate(teamInviteLinkProvider(_slug)),
                ),
              ],
              data: _content,
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _content(TeamInviteLinkDto link) {
    final String? url = link.url;
    if (!link.active || url == null) {
      return <Widget>[
        ..._durations(),
        PdlButton(
          key: keys.teamAdminMembers.inviteLinkCreate,
          label: 'teams.adminMembers.link.create'.tr(),
          icon: PdlIcons.link,
          fullWidth: true,
          loading: _writing,
          onPressed: _writing ? null : _create,
        ),
      ];
    }
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final DateTime? expires = AppFormatters.tryParseDisplayTime(link.expiresAt);
    return <Widget>[
      SelectableText(
        url,
        key: keys.teamAdminMembers.inviteLinkUrl,
        style: t.body,
      ),
      if (expires != null) ...<Widget>[
        const SizedBox(height: PdlSpacing.chipGap),
        Text(
          'teams.adminMembers.link.expiresAt'.tr(
            namedArgs: <String, String>{
              'date': AppFormatters.formatLongDateWithoutWeekday(expires),
            },
          ),
          style: t.xs.copyWith(color: c.textDimmed),
        ),
      ],
      const SizedBox(height: PdlSpacing.section),
      PdlButton(
        key: keys.teamAdminMembers.inviteLinkCopy,
        label: 'teams.adminMembers.link.copy'.tr(),
        icon: PdlIcons.copy,
        fullWidth: true,
        onPressed: () => _copy(url),
      ),
      const SizedBox(height: PdlSpacing.chipGap),
      Builder(
        builder: (BuildContext buttonContext) => PdlButton(
          key: keys.teamAdminMembers.inviteLinkShare,
          label: 'teams.adminMembers.link.share'.tr(),
          icon: PdlIcons.share,
          variant: PdlButtonVariant.outline,
          fullWidth: true,
          onPressed: () => _share(buttonContext, url),
        ),
      ),
      const SizedBox(height: PdlSpacing.section),
      ..._durations(),
      PdlButton(
        key: keys.teamAdminMembers.inviteLinkRenew,
        label: 'teams.adminMembers.link.renew'.tr(),
        variant: PdlButtonVariant.outline,
        fullWidth: true,
        loading: _writing,
        onPressed: _writing ? null : _renew,
      ),
      const SizedBox(height: PdlSpacing.chipGap),
      PdlButton(
        key: keys.teamAdminMembers.inviteLinkRevoke,
        label: 'teams.adminMembers.link.revoke'.tr(),
        variant: PdlButtonVariant.text,
        fullWidth: true,
        onPressed: _writing ? null : _revoke,
      ),
    ];
  }

  /// La durée du lien à créer, en lignes à cocher comme la feuille de rôle.
  List<Widget> _durations() {
    final PdlColors c = context.pdl;
    return <Widget>[
      Text(
        'teams.adminMembers.link.validity'.tr(),
        style: context.pdlText.bodyStrong,
      ),
      for (final int days in kInviteLinkDurations)
        PdlSettingRow(
          key: keys.teamAdminMembers.inviteLinkDays(days),
          title: 'teams.adminMembers.link.days'.plural(days),
          trailing: days == _days
              ? Icon(PdlIcons.check, size: 20, color: c.primary)
              : const SizedBox.shrink(),
          onTap: () => setState(() => _days = days),
        ),
      const SizedBox(height: PdlSpacing.chipGap),
    ];
  }
}
