import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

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
///
/// [cancelLabel] remplace « Annuler » sur le bouton qui ferme sans rien faire.
/// À passer quand l'action commence elle-même par « Annuler » : « Annuler » et
/// « Annuler le voyage » côte à côte ne disent plus lequel garde le voyage. Le
/// bouton dit alors ce qu'il garde : « Garder le voyage » (docs/LEDGER_*.md
/// MOB-206).
///
/// [details] ajoute, sous le message, ce qu'il est utile de savoir avant de
/// répondre ; le corps de la feuille défile alors, les boutons restent.
Future<bool> confirmDestructive(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  String? cancelLabel,
  Widget? leading,
  Widget? details,
}) async =>
    await confirmDestructiveOr(
      context,
      title: title,
      message: message,
      confirmLabel: confirmLabel,
      cancelLabel: cancelLabel,
      leading: leading,
      details: details,
    ) ==
    ConfirmChoice.confirm;

/// Ce qu'on a répondu à [confirmDestructiveOr] ; [keep] aussi quand la
/// feuille est refermée.
enum ConfirmChoice { confirm, alternative, keep }

/// [confirmDestructive] avec une autre issue : [alternativeLabel], un bouton
/// de plus entre les deux, les trois en pleine largeur.
Future<ConfirmChoice> confirmDestructiveOr(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  String? cancelLabel,
  Widget? leading,
  Widget? details,
  String? alternativeLabel,
}) async {
  final ConfirmChoice? choice = await PdlSheet.show<ConfirmChoice>(
    context: context,
    builder: (BuildContext sheetContext) {
      final PdlColors c = sheetContext.pdl;
      final PdlTypography t = sheetContext.pdlText;
      final Widget content = Padding(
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
            ?details,
          ],
        ),
      );
      return PdlSheet(
        header: Text(
          title,
          style: t.sectionTitle.copyWith(color: c.dangerOnSoft),
        ),
        body: details == null ? content : SingleChildScrollView(child: content),
        footer: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.all(PdlSpacing.section),
            child: _ConfirmActions(
              confirmLabel: confirmLabel,
              cancelLabel: cancelLabel ?? 'common.cancel'.tr(),
              alternativeLabel: alternativeLabel,
              onAlternative: () =>
                  Navigator.of(sheetContext).pop(ConfirmChoice.alternative),
              onCancel: () =>
                  Navigator.of(sheetContext).pop(ConfirmChoice.keep),
              onConfirm: () =>
                  Navigator.of(sheetContext).pop(ConfirmChoice.confirm),
            ),
          ),
        ),
      );
    },
  );
  return choice ?? ConfirmChoice.keep;
}

/// « Annuler » (ou « Garder … ») et l'action, côte à côte ; l'une sous
/// l'autre, en pleine largeur, quand l'un des deux libellés ne tient pas dans
/// une moitié (« Supprimer définitivement ») : une action irréversible se lit
/// en entier.
class _ConfirmActions extends StatelessWidget {
  const _ConfirmActions({
    required this.confirmLabel,
    required this.cancelLabel,
    required this.onCancel,
    required this.onConfirm,
    this.alternativeLabel,
    this.onAlternative,
  });

  final String confirmLabel;
  final String cancelLabel;
  final VoidCallback onCancel;
  final VoidCallback onConfirm;
  final String? alternativeLabel;
  final VoidCallback? onAlternative;

  /// La marge horizontale d'un [PdlButton], des deux côtés.
  static const double _buttonPadding = 32;

  bool _fits(BuildContext context, double width) =>
      <String>[confirmLabel, cancelLabel].every(
        (String label) =>
            pdlTextWidth(context, label, context.pdlText.button) +
                _buttonPadding <=
            width,
      );

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (BuildContext context, BoxConstraints constraints) {
      final bool sideBySide =
          alternativeLabel == null &&
          _fits(context, (constraints.maxWidth - PdlSpacing.chipGap) / 2);
      final Widget cancel = PdlButton(
        label: cancelLabel,
        variant: PdlButtonVariant.outline,
        fullWidth: !sideBySide,
        wrapLabel: !sideBySide,
        onPressed: onCancel,
      );
      final Widget confirm = PdlButton(
        key: keys.profile.confirmDestructiveButton,
        label: confirmLabel,
        variant: PdlButtonVariant.danger,
        fullWidth: !sideBySide,
        wrapLabel: !sideBySide,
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
          if (alternativeLabel != null) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            PdlButton(
              key: keys.profile.confirmAlternativeButton,
              label: alternativeLabel!,
              variant: PdlButtonVariant.outline,
              fullWidth: true,
              wrapLabel: true,
              onPressed: onAlternative,
            ),
          ],
          const SizedBox(height: PdlSpacing.chipGap),
          cancel,
        ],
      );
    },
  );
}
