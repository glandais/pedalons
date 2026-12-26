import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../../providers/conversation_providers.dart';
import 'unread_pill.dart';

/// L'icône Messages de l'accueil, à côté de la cloche : un nombre pour les
/// discussions où l'on participe, un point pour les autres. Rien du tout tant
/// qu'aucune de ses équipes n'a la messagerie (ledger `MSG-2`).
class MessagesButton extends ConsumerWidget {
  const MessagesButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ConversationListResponse? list = ref
        .watch(conversationListProvider)
        .value;
    if (list == null || !list.available) return const SizedBox.shrink();
    final int unread = list.unread;

    return Semantics(
      key: keys.messages.headerButton,
      button: true,
      label: unread > 0
          ? 'messages.header.unread'.plural(unread)
          : list.otherUnread
          ? 'messages.header.otherUnread'.tr()
          : 'messages.title'.tr(),
      excludeSemantics: true,
      child: InkResponse(
        onTap: () => context.push(Paths.messages()),
        radius: PdlMetrics.tapTarget / 2,
        child: SizedBox(
          width: PdlMetrics.tapTarget,
          height: PdlMetrics.tapTarget,
          child: Stack(
            alignment: Alignment.center,
            children: <Widget>[
              Icon(PdlIcons.messages, size: 22, color: context.pdl.text),
              if (unread > 0 || list.otherUnread)
                Positioned(
                  top: 8,
                  right: 8,
                  child: UnreadPill(
                    unread: unread > 0 ? unread : null,
                    outlined: true,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
