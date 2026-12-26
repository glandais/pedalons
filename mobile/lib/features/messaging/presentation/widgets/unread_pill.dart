import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../messaging_labels.dart';

/// Les messages non lus : un nombre pour ce à quoi on participe, un simple
/// point pour le reste ([unread] nul). [outlined] le détache d'une icône.
class UnreadPill extends StatelessWidget {
  const UnreadPill({super.key, this.unread, this.outlined = false});

  final int? unread;
  final bool outlined;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final int? unread = this.unread;
    final Border? border = outlined
        ? Border.all(color: c.surface, width: 1.5)
        : null;
    if (unread == null) {
      return Container(
        width: 10,
        height: 10,
        decoration: BoxDecoration(
          color: c.danger,
          shape: BoxShape.circle,
          border: border,
        ),
      );
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
      decoration: BoxDecoration(
        color: c.danger,
        borderRadius: PdlRadii.pillAll,
        border: border,
      ),
      child: Text(
        unreadBadge(unread),
        textAlign: TextAlign.center,
        style: context.pdlText.badge.copyWith(color: c.onPrimary),
      ),
    );
  }
}
