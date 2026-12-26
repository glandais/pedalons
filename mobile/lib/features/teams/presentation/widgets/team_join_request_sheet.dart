import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../keys.dart';
import '../../data/team_join_requests_repository.dart';
import '../../providers/team_change.dart';

/// Ouvre « Demander à rejoindre » (ledger `API-341`). `true` une fois la
/// demande envoyée.
Future<bool> showTeamJoinRequestSheet(
  BuildContext context, {
  required TeamDetailDto team,
}) async {
  final bool? sent = await PdlSheet.show<bool>(
    context: context,
    builder: (BuildContext _) => _JoinRequestSheet(team: team),
  );
  return sent ?? false;
}

/// La feuille d'une demande en attente. `true` : la retirer.
Future<bool> showPendingJoinRequestSheet(BuildContext context) async {
  final bool? withdraw = await PdlSheet.show<bool>(
    context: context,
    builder: (BuildContext sheetContext) => PdlSheet(
      title: 'teams.joinRequest.pending'.tr(),
      body: Padding(
        padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
        child: Text(
          'teams.joinRequest.withdrawConfirm'.tr(),
          style: sheetContext.pdlText.sub,
        ),
      ),
      footer: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.all(PdlSpacing.section),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              PdlButton(
                key: keys.team.requestWithdraw,
                label: 'teams.joinRequest.withdraw'.tr(),
                variant: PdlButtonVariant.danger,
                fullWidth: true,
                onPressed: () => Navigator.of(sheetContext).pop(true),
              ),
              const SizedBox(height: PdlSpacing.chipGap),
              PdlButton(
                label: 'teams.joinRequest.withdrawKeep'.tr(),
                variant: PdlButtonVariant.outline,
                fullWidth: true,
                onPressed: () => Navigator.of(sheetContext).pop(false),
              ),
            ],
          ),
        ),
      ),
    ),
  );
  return withdraw ?? false;
}

/// Un message facultatif, Envoyer. Aucun succès optimiste, et le texte survit
/// à l'échec.
class _JoinRequestSheet extends ConsumerStatefulWidget {
  const _JoinRequestSheet({required this.team});

  final TeamDetailDto team;

  @override
  ConsumerState<_JoinRequestSheet> createState() => _JoinRequestSheetState();
}

class _JoinRequestSheetState extends ConsumerState<_JoinRequestSheet> {
  final TextEditingController _controller = TextEditingController();
  bool _sending = false;
  String? _error;

  int get _length => _controller.text.trim().length;

  bool get _withinBounds => _length <= kJoinRequestMessageMaxLength;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (!_withinBounds || _sending) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    final String slug = widget.team.slug;
    final ProviderContainer container = ProviderScope.containerOf(
      context,
      listen: false,
    );
    final ScaffoldMessengerState messenger = ScaffoldMessenger.of(context);
    try {
      await ref
          .read(teamJoinRequestsRepositoryProvider)
          .request(slug, message: _controller.text);
      notifyTeamChanged(container, slug);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (error, stackTrace) {
      final ApiError resolved = resolveApiError(error, stackTrace);
      // La fiche derrière la feuille n'est plus à jour : la relire, fermer la
      // feuille et dire pourquoi, comme le site.
      if (resolved.code == 'ALREADY_MEMBER' ||
          resolved.code == 'TEAM_JOIN_REQUEST_NOT_NEEDED' ||
          resolved.code == 'TEAM_JOIN_REQUEST_TOO_SOON') {
        notifyTeamChanged(
          container,
          slug,
          contentScopeChanged: resolved.code == 'ALREADY_MEMBER',
        );
        messenger
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              content: Text(resolved.message),
              behavior: SnackBarBehavior.floating,
            ),
          );
        if (mounted) Navigator.of(context).pop(false);
        return;
      }
      if (!mounted) return;
      setState(() {
        _sending = false;
        _error = resolved.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    OutlineInputBorder border(Color color, [double width = 1]) =>
        OutlineInputBorder(
          borderRadius: PdlRadii.mdAll,
          borderSide: BorderSide(color: color, width: width),
        );

    // Pas de fermeture pendant l'envoi : son issue ne serait jamais dite.
    return PopScope(
      canPop: !_sending,
      child: PdlSheet(
        title: 'teams.joinRequest.open'.tr(),
        body: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Text(
                'teams.joinRequest.intro'.tr(
                  namedArgs: <String, String>{'team': widget.team.name},
                ),
                style: t.sub,
              ),
              const SizedBox(height: PdlSpacing.cardTight),
              TextField(
                key: keys.joinRequestSheet.message,
                controller: _controller,
                onChanged: (_) => setState(() {}),
                minLines: 3,
                maxLines: 6,
                enabled: !_sending,
                textCapitalization: TextCapitalization.sentences,
                // La frappe n'est pas coupée à la borne : le compteur le dit
                // et l'envoi s'arrête.
                inputFormatters: <TextInputFormatter>[
                  LengthLimitingTextInputFormatter(
                    kJoinRequestMessageMaxLength + 100,
                  ),
                ],
                style: t.body,
                decoration: InputDecoration(
                  labelText: 'teams.joinRequest.messageLabel'.tr(),
                  alignLabelWithHint: true,
                  hintText: 'teams.joinRequest.messageHint'.tr(),
                  hintStyle: t.body.copyWith(color: c.textPlaceholder),
                  filled: true,
                  fillColor: c.surfaceAlt,
                  border: border(c.border),
                  enabledBorder: border(_withinBounds ? c.border : c.danger),
                  focusedBorder: border(
                    _withinBounds ? c.primary : c.danger,
                    2,
                  ),
                ),
              ),
              const SizedBox(height: 6),
              Text(
                '$_length / $kJoinRequestMessageMaxLength',
                textAlign: TextAlign.end,
                style: t.xs.copyWith(
                  color: _withinBounds ? c.textDimmed : c.dangerOnSoft,
                ),
              ),
              if (_error != null) ...<Widget>[
                const SizedBox(height: PdlSpacing.cardTight),
                PdlBanner(
                  key: keys.joinRequestSheet.error,
                  tone: PdlBannerTone.danger,
                  message: _error!,
                ),
              ],
            ],
          ),
        ),
        footer: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.chipGap,
              PdlSpacing.section,
              PdlSpacing.chipGap,
            ),
            child: PdlButton(
              key: keys.joinRequestSheet.send,
              label: _error == null
                  ? 'teams.joinRequest.send'.tr()
                  : 'common.retry'.tr(),
              loadingLabel: 'teams.joinRequest.sending'.tr(),
              loading: _sending,
              enabled: _withinBounds,
              fullWidth: true,
              onPressed: _send,
            ),
          ),
        ),
      ),
    );
  }
}
