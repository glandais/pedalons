import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import 'dashboard/dashboard_section.dart' show openTeamWebPage;

/// « Équipe complète » vu par une personne qui administre l'équipe : ce que
/// dit l'offre Essentielle, et le lien de contact pour la lever — la page
/// d'assistance du site, l'app n'en a pas l'écran. Une seule bannière pour la
/// page Membres, le tableau de bord et la feuille d'invitation (ledger
/// `MOB-194`). [over] : l'équipe dépasse la limite (repassée en offre
/// Essentielle).
class TeamFullBanner extends StatelessWidget {
  const TeamFullBanner({
    super.key,
    required this.limit,
    this.over = false,
    this.contactKey,
  });

  final int limit;
  final bool over;
  final Key? contactKey;

  @override
  Widget build(BuildContext context) {
    return PdlBanner(
      tone: PdlBannerTone.warn,
      message:
          (over ? 'teams.adminMembers.overLimit' : 'teams.adminMembers.full')
              .tr(namedArgs: <String, String>{'limit': '$limit'}),
      action: PdlButton(
        key: contactKey,
        label: 'teams.adminMembers.contact'.tr(),
        variant: PdlButtonVariant.text,
        size: PdlButtonSize.sm,
        onPressed: () => openTeamWebPage(context, Paths.support()),
      ),
    );
  }
}
