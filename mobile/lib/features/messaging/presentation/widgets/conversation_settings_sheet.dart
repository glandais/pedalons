import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../api/pedalons_api_client.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../keys.dart';
import '../../providers/conversation_providers.dart';
import '../messaging_labels.dart';

/// Les réglages d'une conversation : ce qui en est poussé, qui la lit, et pour
/// l'organisation l'ouvrir ou la fermer. [onSeeRide] ouvre sa sortie.
Future<void> showConversationSettings(
  BuildContext context,
  ConversationDto conversation, {
  required VoidCallback onSeeRide,
}) async {
  final bool? seeRide = await PdlSheet.show<bool>(
    context: context,
    builder: (BuildContext context) =>
        _ConversationSettingsSheet(conversationId: conversation.id),
  );
  if (seeRide ?? false) onSeeRide();
}

class _ConversationSettingsSheet extends ConsumerStatefulWidget {
  const _ConversationSettingsSheet({required this.conversationId});

  final String conversationId;

  @override
  ConsumerState<_ConversationSettingsSheet> createState() =>
      _ConversationSettingsSheetState();
}

class _ConversationSettingsSheetState
    extends ConsumerState<_ConversationSettingsSheet> {
  bool _busy = false;
  String? _error;

  Future<void> _run(Future<Object?> Function(MessagingClient) call) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    String? failure;
    try {
      await call(ref.read(messagingClientProvider));
      if (!mounted) return;
      invalidateConversations(ref.invalidate);
      ref.invalidate(conversationProvider(widget.conversationId));
      await ref.read(conversationProvider(widget.conversationId).future);
    } catch (error, stackTrace) {
      failure = getErrorMessage(error, stackTrace);
    }
    if (!mounted) return;
    setState(() {
      _busy = false;
      _error = failure;
    });
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final ConversationDto? conversation = ref
        .watch(conversationProvider(widget.conversationId))
        .value;
    if (conversation == null) return const SizedBox.shrink();
    final bool open = conversation.state == ConversationState.open.toJson();
    final String? error = _error;

    return PdlSheet(
      title: 'messages.settings.title'.tr(),
      bodyPadding: EdgeInsets.zero,
      footer: const SafeArea(top: false, child: SizedBox(height: 8)),
      children: <Widget>[
        if (error != null)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
            child: PdlBanner(tone: PdlBannerTone.danger, message: error),
          ),
        PdlSettingRow(
          icon: PdlIcons.visibilityTeam,
          title: readersLabel(
            conversation.groupId == null
                ? null
                : conversationTitle(conversation),
            conversation.readerCount,
          ),
        ),
        PdlSettingRow(
          key: keys.messages.seeRideRow,
          icon: PdlIcons.ride,
          title: 'messages.list.seeRide'.tr(),
          onTap: () => Navigator.of(context).pop(true),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(
            PdlSpacing.section,
            PdlSpacing.sectionTightV,
            PdlSpacing.section,
            0,
          ),
          child: PdlSectionHeader(
            title: 'messages.menu.notifications'.tr(),
            subsection: true,
          ),
        ),
        for (final ConversationNotifyLevel level
            in ConversationNotifyLevel.$valuesDefined)
          Semantics(
            inMutuallyExclusiveGroup: true,
            checked: level.toJson() == conversation.notifyLevel,
            child: PdlSettingRow(
              key: keys.messages.level(level.toJson()),
              title: 'messages.level.${level.toJson()}'.tr(),
              trailing: level.toJson() == conversation.notifyLevel
                  ? Icon(PdlIcons.check, size: 20, color: c.primary)
                  : const SizedBox.shrink(),
              onTap: () => _run(
                (MessagingClient client) => client.setConversationNotifications(
                  conversationId: conversation.id,
                  body: ConversationNotificationsRequest(level: level.toJson()),
                ),
              ),
            ),
          ),
        if (conversation.canModerate)
          PdlSettingRow(
            key: keys.messages.stateRow,
            icon: open ? PdlIcons.visibilityTeam : PdlIcons.messages,
            title: open
                ? 'messages.menu.close'.tr()
                : 'messages.menu.reopen'.tr(),
            trailing: const SizedBox.shrink(),
            onTap: () => _run(
              (MessagingClient client) => client.setConversationState(
                conversationId: conversation.id,
                body: ConversationStateRequest(open: !open),
              ),
            ),
          ),
      ],
    );
  }
}
