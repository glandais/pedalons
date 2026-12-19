import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/widgets/markdown_content.dart';
import '../../../../core/widgets/media_attachments.dart';

/// Si l'équipe a écrit sa présentation.
bool hasTeamDescription(TeamDetailDto team) =>
    team.about.markdown.trim().isNotEmpty;

/// « À propos » : la présentation que l'équipe a écrite, puis ses pièces
/// jointes. Sur la section « À propos », et sur le tableau de bord quand il
/// n'a rien d'autre à montrer (docs/LEDGER_*.md MOB-242).
class TeamDescription extends StatelessWidget {
  const TeamDescription({super.key, required this.team});

  final TeamDetailDto team;

  @override
  Widget build(BuildContext context) {
    final List<AssetDto> attachments = team.about.assets.attachments;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (hasTeamDescription(team)) ...<Widget>[
          PdlSectionHeader(title: 'teams.about'.tr()),
          MarkdownContent(
            data: team.about.markdown,
            images: team.about.assets.images,
          ),
          const SizedBox(height: PdlSpacing.section),
        ],
        if (attachments.isNotEmpty) ...<Widget>[
          MediaAttachments(attachments: attachments, spacingBefore: 0),
          const SizedBox(height: PdlSpacing.section),
        ],
      ],
    );
  }
}
