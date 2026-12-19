import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/theme/pdl_colors.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_typography.dart';
import '../../../../../core/utils/formatters.dart';
import 'ride_group_editor.dart';

/// « Publication programmée » d'un brouillon, commune aux éditeurs de sortie,
/// de voyage et de publication : la ligne qui ouvre le choix de la date, et
/// l'aide dessous.
///
/// Sans date, la ligne dit « Publier à la main » et il n'y a **pas d'aide** :
/// « publié automatiquement à cette date » y contredisait la ligne (ledger
/// `MOB-212`).
class PublishAtField extends StatelessWidget {
  const PublishAtField({
    super.key,
    required this.rowKey,
    required this.publishAt,
    required this.valid,
    required this.onTap,
    required this.onClear,
  });

  final Key rowKey;

  /// L'heure murale du formulaire, ou `null` : publié à la main.
  final DateTime? publishAt;

  /// Faux pour une date passée.
  final bool valid;
  final VoidCallback? onTap;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final DateTime? at = publishAt;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        PdlSettingRow(
          key: rowKey,
          padding: EdgeInsets.zero,
          icon: PdlIcons.reminder,
          title: 'rides.editor.publishAt'.tr(),
          subtitle: at == null
              ? 'rides.editor.publishAtNone'.tr()
              : AppFormatters.formatLongDateTime(at),
          trailing: at == null ? null : EditorClearButton(onTap: onClear),
          onTap: onTap,
        ),
        if (at != null)
          Text(
            valid
                ? 'rides.editor.publishAtHint'.tr()
                : 'rides.editor.publishAtPast'.tr(),
            style: context.pdlText.xs.copyWith(
              color: valid ? c.textDimmed : c.danger,
            ),
          ),
      ],
    );
  }
}
