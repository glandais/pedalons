import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/pdl/pdl.dart';
import '../../../core/preferences/error_reports_preference.dart';
import '../../../core/theme/pdl_icons.dart';

/// L'interrupteur « Envoyer automatiquement les rapports d'erreur ».
///
/// Dans le profil, et en tête de la politique de confidentialité, seul endroit
/// où le trouver sans session (docs/LEDGER_*.md ISSUE-11) — le pendant de
/// `/confidentialite` sur le site.
///
/// Réglage d'appareil, sans aller-retour serveur : il ne peut pas échouer,
/// donc pas de bandeau.
class AutoErrorReportsCard extends ConsumerWidget {
  const AutoErrorReportsCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return PdlCard(
      padding: PdlCardPadding.none,
      child: PdlSettingRow(
        icon: PdlIcons.bug,
        title: 'feedback.autoReports.title'.tr(),
        subtitle: 'feedback.autoReports.hint'.tr(),
        trailing: PdlSwitch(
          value: ref.watch(autoErrorReportsProvider),
          onChanged: (bool value) =>
              ref.read(autoErrorReportsProvider.notifier).set(value),
          semanticLabel: 'feedback.autoReports.title'.tr(),
        ),
      ),
    );
  }
}
