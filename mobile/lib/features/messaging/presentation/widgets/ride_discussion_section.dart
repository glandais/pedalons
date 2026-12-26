import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../api/pedalons_api_client.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../../rides/domain/group_title.dart';
import '../../../rides/providers/ride_detail_provider.dart' show RideKey;
import '../../providers/conversation_providers.dart';
import '../messaging_labels.dart';
import 'unread_pill.dart';

/// La discussion d'une sortie, à la place de ses commentaires (ledger
/// `MSG-2`) : une carte par conversation, son dernier message et un bouton
/// qui l'ouvre plein écran. Sur la vue d'un groupe, celle du groupe d'abord.
class RideDiscussionSection extends ConsumerWidget {
  const RideDiscussionSection({
    super.key,
    required this.rideKey,
    this.group,
    this.joinAction,
  });

  final RideKey rideKey;

  /// Le groupe montré, sur une sortie qui en a plusieurs.
  final RideGroupDto? group;

  /// « Rejoindre » ou « Changer pour » ce groupe, quand c'est possible : ce
  /// qui ouvre une discussion réservée.
  final Widget? joinAction;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AsyncValue<RideConversationsDto> query = ref.watch(
      rideConversationsProvider(rideKey),
    );
    final RideConversationsDto? data = query.value;
    final RideGroupDto? group = this.group;

    final List<Widget> cards = <Widget>[
      if (data == null)
        if (query.hasError && !query.isLoading)
          PdlBanner(
            tone: PdlBannerTone.warn,
            message: getErrorMessage(query.error!),
            action: PdlButton(
              label: 'common.retry'.tr(),
              variant: PdlButtonVariant.outline,
              size: PdlButtonSize.sm,
              onPressed: () => ref.invalidate(rideConversationsProvider),
            ),
          )
        else
          const PdlSkeletonCard(variant: PdlSkeletonCardVariant.person)
      else ...<Widget>[
        if (group != null)
          for (final GroupConversationDto channel in data.groups)
            if (channel.groupId == group.id)
              _DiscussionCard(
                key: keys.messages.rideGroupDiscussion,
                rideKey: rideKey,
                groupId: group.id,
                group: groupLabel(group.name),
                title: groupLabel(group.name),
                conversation: channel.conversation,
                readable: channel.readable,
                canOpen: channel.canOpen,
                readerCount: channel.readerCount,
                joinAction: joinAction,
              ),
        _DiscussionCard(
          key: keys.messages.rideDiscussion,
          rideKey: rideKey,
          title: 'messages.ride.wholeTeam'.tr(),
          conversation: data.discussion,
          canOpen: data.canOpenDiscussion,
          readerCount: data.readerCount,
        ),
      ],
    ];

    return DetailSection(
      title: 'messages.ride.title'.tr(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: PdlSpacing.cardTight,
        children: cards,
      ),
    );
  }
}

class _DiscussionCard extends ConsumerStatefulWidget {
  const _DiscussionCard({
    super.key,
    required this.rideKey,
    required this.title,
    required this.conversation,
    required this.canOpen,
    required this.readerCount,
    this.groupId,
    this.group,
    this.readable = true,
    this.joinAction,
  });

  final RideKey rideKey;
  final String title;
  final ConversationDto? conversation;
  final bool canOpen;
  final int? readerCount;
  final String? groupId;
  final String? group;
  final bool readable;
  final Widget? joinAction;

  @override
  ConsumerState<_DiscussionCard> createState() => _DiscussionCardState();
}

class _DiscussionCardState extends ConsumerState<_DiscussionCard> {
  bool _opening = false;
  String? _error;

  /// Ouvre la conversation ; la crée d'abord si personne n'y a encore écrit.
  Future<void> _open() async {
    final ConversationDto? conversation = widget.conversation;
    if (conversation != null) {
      context.push(Paths.conversation(conversation.id));
      return;
    }
    if (_opening) return;
    setState(() {
      _opening = true;
      _error = null;
    });
    try {
      final ConversationDto opened = await ref
          .read(messagingClientProvider)
          .openRideConversation(
            teamSlug: widget.rideKey.teamSlug,
            rideSlug: widget.rideKey.rideSlug,
            body: RideConversationRequest(groupId: widget.groupId),
          );
      if (!mounted) return;
      invalidateConversations(ref.invalidate);
      context.push(Paths.conversation(opened.id));
    } catch (error, stackTrace) {
      if (mounted) setState(() => _error = getErrorMessage(error, stackTrace));
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final PdlTypography t = context.pdlText;
    final String? group = widget.group;
    final String? error = _error;
    final Widget? joinAction = widget.joinAction;

    // Rien sur ce qui s'y dit, ni même s'il y a une discussion : pas d'extrait
    // ni de compte.
    if (!widget.readable) {
      return _card(<Widget>[
        Text(
          'messages.ride.reserved.title'.tr(
            namedArgs: <String, String>{'group': group ?? widget.title},
          ),
          style: t.cardTitle,
        ),
        Text(
          joinAction != null
              ? 'messages.ride.reserved.join'.tr()
              : 'messages.ride.reserved.description'.tr(),
          style: t.sub,
        ),
        if (joinAction != null)
          Align(alignment: AlignmentDirectional.centerStart, child: joinAction),
      ]);
    }

    final ConversationDto? conversation = widget.conversation;
    // Le dernier message vient de la liste des conversations, qui seule le
    // porte ; une sortie ancienne n'y est plus, la carte s'en passe.
    final MessageDto? last = conversation == null
        ? null
        : ref
              .watch(conversationListProvider)
              .value
              ?.items
              .where((ConversationDto c) => c.id == conversation.id)
              .firstOrNull
              ?.lastMessage;
    final int unread = conversation?.unread ?? 0;
    final String? text = last != null
        ? messagePreview(last)
        : conversation != null
        ? (conversation.lastSeq == 0 ? 'messages.empty.thread'.tr() : null)
        : !widget.canOpen
        ? (group == null
              ? 'messages.ride.nothing'.tr()
              : 'messages.ride.groupNotOpened'.tr())
        : group == null
        ? 'messages.empty.ride'.tr()
        : 'messages.empty.group'.tr(
            namedArgs: <String, String>{'group': group},
          );

    return _card(<Widget>[
      Row(
        children: <Widget>[
          Expanded(child: Text(widget.title, style: t.cardTitle)),
          if (unread > 0)
            Semantics(
              label: 'messages.unreadCount'.plural(unread),
              excludeSemantics: true,
              child: UnreadPill(unread: unread),
            ),
        ],
      ),
      if (text != null)
        Text(text, style: t.body, maxLines: 3, overflow: TextOverflow.ellipsis),
      Text(
        readersLabel(group, conversation?.readerCount ?? widget.readerCount),
        style: t.xs,
      ),
      if (error != null) PdlBanner(tone: PdlBannerTone.danger, message: error),
      if (conversation != null || widget.canOpen)
        PdlButton(
          key: group == null
              ? keys.messages.openTeamDiscussion
              : keys.messages.openGroupDiscussion,
          label: conversation != null
              ? 'messages.ride.open'.tr()
              : 'messages.ride.start'.tr(),
          variant: PdlButtonVariant.outline,
          fullWidth: true,
          loading: _opening,
          onPressed: _open,
        ),
    ]);
  }

  Widget _card(List<Widget> children) => PdlCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: PdlSpacing.chipGap,
      children: children,
    ),
  );
}
