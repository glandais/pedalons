import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/locale_context.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/link_launcher.dart';
import '../../../../keys.dart';
import '../../providers/team_members_push_reach_provider.dart';

/// Les slugs de l'article « Régler ses notifications », ceux de
/// `frontend/src/pages/help/helpCatalog.ts`.
const Map<String, String> _helpSlugs = <String, String>{
  'fr': 'regler-ses-notifications',
  'en': 'set-up-notifications',
};

/// « n membres sur N reçoivent les notifications push », en tête de
/// « Membres » — `MembersPushReach` au site (docs/LEDGER_*.md NOTIF-34).
///
/// Sans nombre à montrer (équipe trop petite, push absent du serveur) ou en
/// échec : **aucun bloc**.
class TeamPushReachCard extends ConsumerStatefulWidget {
  const TeamPushReachCard({super.key, required this.teamSlug});

  final String teamSlug;

  @override
  ConsumerState<TeamPushReachCard> createState() => _TeamPushReachCardState();
}

class _TeamPushReachCardState extends ConsumerState<TeamPushReachCard> {
  /// `null` tant qu'on n'a pas essayé, puis si la copie a réussi.
  bool? _copied;

  String _helpUrl() {
    final String slug = _helpSlugs[getCurrentLocale()] ?? _helpSlugs['en']!;
    return webPageUrl('${Paths.help()}/$slug');
  }

  Future<void> _copyHelpLink() async {
    bool copied = true;
    try {
      await Clipboard.setData(ClipboardData(text: _helpUrl()));
    } on Object {
      copied = false;
    }
    if (mounted) setState(() => _copied = copied);
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final AsyncValue<PushReachDto> reach = ref.watch(
      membersPushReachProvider(widget.teamSlug),
    );
    final PushReachDto? value = reach.hasError ? null : reach.value;
    final int? reachable = value?.reachable;
    if (value == null || !value.available || reachable == null) {
      return const SizedBox.shrink();
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.section,
        PdlSpacing.section,
        0,
      ),
      child: PdlCard(
        key: keys.teamAdminMembers.pushReach,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text(
              'teams.reach.title'.tr(
                namedArgs: <String, String>{
                  'reachable': '$reachable',
                  'total': '${value.total}',
                },
              ),
              style: t.cardTitle,
            ),
            const SizedBox(height: PdlSpacing.chipGap),
            // Décorative : le titre dit le nombre.
            ExcludeSemantics(
              child: PdlProgressBar(
                value: reachable / value.total,
                color: c.primary,
              ),
            ),
            const SizedBox(height: PdlSpacing.chipGap),
            Text(
              'teams.reach.hint'.tr(),
              style: t.xs.copyWith(color: c.textDimmed),
            ),
            const SizedBox(height: PdlSpacing.chipGap),
            PdlButton(
              key: keys.teamAdminMembers.copyHelp,
              label: _copied == true
                  ? 'teams.reach.copiedHelp'.tr()
                  : 'teams.reach.copyHelp'.tr(),
              icon: _copied == true ? PdlIcons.check : PdlIcons.link,
              variant: PdlButtonVariant.outline,
              size: PdlButtonSize.sm,
              fullWidth: true,
              wrapLabel: true,
              onPressed: _copyHelpLink,
            ),
            // Presse-papiers refusé : l'adresse, à copier à la main.
            if (_copied == false) ...<Widget>[
              const SizedBox(height: PdlSpacing.chipGap),
              Text('teams.reach.copyFailed'.tr(), style: t.sub),
              SelectableText(_helpUrl(), style: t.body),
            ],
          ],
        ),
      ),
    );
  }
}
