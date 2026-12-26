import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/lists/list_states.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/push_location.dart';
import '../../../../keys.dart';
import '../../providers/conversation_providers.dart';
import '../../providers/thread_provider.dart';
import '../messaging_labels.dart';
import '../widgets/conversation_settings_sheet.dart';
import '../widgets/conversation_view.dart';

/// Une conversation, plein écran (ledger `MSG-2`) : ouverte depuis la fiche de
/// sa sortie, la liste des messages, un push ou un lien.
class ConversationPage extends ConsumerWidget {
  const ConversationPage({super.key, required this.conversationId});

  final String conversationId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AsyncValue<ConversationDto> query = ref.watch(
      conversationProvider(conversationId),
    );
    final ConversationDto? conversation = query.value;
    final Object? error = query.error;
    final bool refused = isAccessRefused(error);

    return Scaffold(
      backgroundColor: context.pdl.bg,
      appBar: PdlAppBar(
        titleWidget: conversation == null || refused
            ? null
            : _Title(conversation: conversation),
        title: 'messages.title'.tr(),
        onBack: () =>
            context.canPop() ? context.pop() : context.go(Paths.messages()),
        backSemanticLabel: 'common.back'.tr(),
        actions: <Widget>[
          if (conversation != null && !refused)
            PdlAppBarAction(
              key: keys.messages.settingsButton,
              icon: PdlIcons.settings,
              semanticLabel: 'messages.menu.ariaLabel'.tr(),
              onPressed: () => showConversationSettings(
                context,
                conversation,
                onSeeRide: () {
                  if (context.mounted) _seeRide(context, conversation);
                },
              ),
            ),
        ],
      ),
      body: refused
          ? const ConversationNoAccess()
          : conversation != null
          ? ConversationView(conversation: conversation)
          : error != null && !query.isLoading
          ? Center(
              child: ListLoadError(
                error: error,
                onRetry: () =>
                    ref.invalidate(conversationProvider(conversationId)),
              ),
            )
          : const PdlSkeletonCardList(
              variant: PdlSkeletonCardVariant.person,
              count: 5,
            ),
    );
  }

  void _seeRide(BuildContext context, ConversationDto conversation) {
    final String? groupId = conversation.groupId;
    pushLocation(
      context,
      groupId != null && conversation.groupName != null
          ? Paths.rideGroup(
              conversation.teamSlug,
              conversation.rideSlug,
              groupId,
            )
          : Paths.ride(conversation.teamSlug, conversation.rideSlug),
    );
  }
}

class _Title extends StatelessWidget {
  const _Title({required this.conversation});

  final ConversationDto conversation;

  @override
  Widget build(BuildContext context) {
    final PdlTypography t = context.pdlText;
    final DateTime? at = DateTime.tryParse(conversation.rideDateTime);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Text(
          conversationFullTitle(conversation),
          style: t.bodyStrong,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        Text(
          <String>[
            if (at != null) AppFormatters.formatFullDate(at),
            conversation.teamName,
          ].join(' · '),
          style: t.xs.copyWith(color: context.pdl.textDimmed),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ],
    );
  }
}
