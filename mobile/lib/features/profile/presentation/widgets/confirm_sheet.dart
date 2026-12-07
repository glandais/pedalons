import 'package:easy_localization/easy_localization.dart';

import '../../../../core/material.dart';

import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';

/// Une confirmation destructive : **question fermée, puis conséquence**.
///
/// La maquette ne l'applique qu'à la suppression de compte ; le plan l'étend à
/// supprimer une clé d'accès et déconnecter un appareil GPS — deux actions qu'on ne défait pas d'un geste et dont on ne mesure pas la
/// portée sans qu'on la dise.
///
/// L'action est un **contour rouge, jamais un aplat** : un aplat rouge pleine
/// largeur se touche par réflexe.
///
/// [leading] montre, au-dessus du message, ce que l'action vise quand un nom
/// ne suffit pas à le reconnaître — la puce d'un tag.
Future<bool> confirmDestructive(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  Widget? leading,
}) async {
  final bool? confirmed = await PdlSheet.show<bool>(
    context: context,
    builder: (BuildContext sheetContext) {
      final PdlColors c = sheetContext.pdl;
      final PdlTypography t = sheetContext.pdlText;
      return PdlSheet(
        header: Text(
          title,
          style: t.sectionTitle.copyWith(color: c.dangerOnSoft),
        ),
        body: Padding(
          padding: const EdgeInsets.fromLTRB(
            PdlSpacing.section,
            8,
            PdlSpacing.section,
            0,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (leading != null) ...<Widget>[
                leading,
                const SizedBox(height: PdlSpacing.chipGap),
              ],
              Text(
                message,
                key: keys.profile.confirmDestructiveMessage,
                style: t.sub,
              ),
            ],
          ),
        ),
        footer: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.all(PdlSpacing.section),
            child: _ConfirmActions(
              confirmLabel: confirmLabel,
              onCancel: () => Navigator.of(sheetContext).pop(false),
              onConfirm: () => Navigator.of(sheetContext).pop(true),
            ),
          ),
        ),
      );
    },
  );
  return confirmed ?? false;
}

/// « Annuler » et l'action, côte à côte ; l'une sous l'autre, en pleine
/// largeur, quand le libellé de l'action ne tient pas dans une moitié
/// (« Supprimer définitivement ») : une action irréversible se lit en entier.
class _ConfirmActions extends StatelessWidget {
  const _ConfirmActions({
    required this.confirmLabel,
    required this.onCancel,
    required this.onConfirm,
  });

  final String confirmLabel;
  final VoidCallback onCancel;
  final VoidCallback onConfirm;

  /// La marge horizontale d'un [PdlButton], des deux côtés.
  static const double _buttonPadding = 32;

  bool _fits(BuildContext context, double width) {
    final TextPainter painter = TextPainter(
      text: TextSpan(
        text: confirmLabel,
        style: context.pdlText.button.merge(
          MediaQuery.boldTextOf(context)
              ? const TextStyle(fontWeight: FontWeight.bold)
              : null,
        ),
      ),
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final double needed = painter.width + _buttonPadding;
    painter.dispose();
    return needed <= width;
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (BuildContext context, BoxConstraints constraints) {
      final bool sideBySide = _fits(
        context,
        (constraints.maxWidth - PdlSpacing.chipGap) / 2,
      );
      final Widget cancel = PdlButton(
        label: 'common.cancel'.tr(),
        variant: PdlButtonVariant.outline,
        fullWidth: !sideBySide,
        onPressed: onCancel,
      );
      final Widget confirm = PdlButton(
        key: keys.profile.confirmDestructiveButton,
        label: confirmLabel,
        variant: PdlButtonVariant.danger,
        fullWidth: !sideBySide,
        onPressed: onConfirm,
      );
      if (sideBySide) {
        return Row(
          children: <Widget>[
            Expanded(child: cancel),
            const SizedBox(width: PdlSpacing.chipGap),
            Expanded(child: confirm),
          ],
        );
      }
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          confirm,
          const SizedBox(height: PdlSpacing.chipGap),
          cancel,
        ],
      );
    },
  );
}
