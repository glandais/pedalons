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
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../providers/conversation_providers.dart';
import '../messaging_labels.dart';
import '../widgets/unread_pill.dart';

/// Toutes les conversations de la personne, comme la page du site (ledger
/// `MSG-2`) : d'abord les sorties où elle participe, puis les autres, par
/// équipe. Dans la branche Accueil, d'où son icône l'ouvre.
class MessagesPage extends ConsumerWidget {
  const MessagesPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AsyncValue<ConversationListResponse?> list = ref.watch(
      conversationListProvider,
    );

    return Scaffold(
      backgroundColor: context.pdl.bg,
      appBar: PdlAppBar(
        title: 'messages.title'.tr(),
        onBack: () =>
            context.canPop() ? context.pop() : context.go(Paths.home()),
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: PdlRefresh(
        onRefresh: () => ref.refresh(conversationListProvider.future),
        child: CustomScrollView(
          key: keys.messages.list,
          primary: true,
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: <Widget>[
            ..._content(ref, list),
            const SliverPadding(padding: EdgeInsets.only(bottom: 32)),
          ],
        ),
      ),
    );
  }

  List<Widget> _content(
    WidgetRef ref,
    AsyncValue<ConversationListResponse?> list,
  ) {
    final List<ConversationDto>? items = list.value?.items;
    if (items == null) {
      final Object? error = list.error;
      if (error != null && !list.isLoading) {
        return <Widget>[
          ListStateSliver(
            child: ListLoadError(
              error: error,
              onRetry: () => ref.invalidate(conversationListProvider),
            ),
          ),
        ];
      }
      return const <Widget>[
        SliverPadding(
          padding: EdgeInsets.only(top: PdlSpacing.chipGap),
          sliver: SliverToBoxAdapter(
            child: PdlSkeletonCardList(
              variant: PdlSkeletonCardVariant.person,
              count: 6,
            ),
          ),
        ),
      ];
    }
    if (items.isEmpty) {
      return <Widget>[
        ListStateSliver(
          child: PdlEmptyState(
            variant: PdlEmptyVariant.empty,
            icon: PdlIcons.messages,
            title: 'messages.empty.title'.tr(),
            message: 'messages.empty.description'.tr(),
          ),
        ),
      ];
    }

    final List<ConversationDto> followed = <ConversationDto>[
      for (final ConversationDto item in items)
        if (item.followed) item,
    ];
    final Map<String, List<ConversationDto>> byTeam =
        <String, List<ConversationDto>>{};
    for (final ConversationDto item in items) {
      if (item.followed) continue;
      byTeam.putIfAbsent(item.teamSlug, () => <ConversationDto>[]).add(item);
    }
    return <Widget>[
      if (followed.isNotEmpty) ..._section('messages.list.mine'.tr(), followed),
      for (final List<ConversationDto> team in byTeam.values)
        ..._section(team.first.teamName, team),
    ];
  }

  List<Widget> _section(String title, List<ConversationDto> items) => <Widget>[
    SliverToBoxAdapter(
      child: PdlSectionHeader(
        title: title,
        subsection: true,
        padding: const EdgeInsets.fromLTRB(
          PdlSpacing.section,
          PdlSpacing.detailSubsectionGap,
          PdlSpacing.section,
          PdlSpacing.badgeGap,
        ),
      ),
    ),
    SliverList.builder(
      itemCount: items.length,
      itemBuilder: (BuildContext context, int i) =>
          _ConversationRow(conversation: items[i]),
    ),
  ];
}

class _ConversationRow extends StatelessWidget {
  _ConversationRow({required this.conversation})
    : super(key: keys.messages.row(conversation.id));

  final ConversationDto conversation;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final MessageDto? last = conversation.lastMessage;
    final DateTime? at = DateTime.tryParse(conversation.lastMessageAt ?? '');
    final bool unread = conversation.unread > 0;

    return MergeSemantics(
      child: Semantics(
        button: true,
        child: InkWell(
          onTap: () => context.push(Paths.conversation(conversation.id)),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: PdlSpacing.section,
              vertical: PdlSpacing.sectionTightV,
            ),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(
                        conversationFullTitle(conversation),
                        style: unread ? t.bodyStrong : t.body,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (last != null)
                        Text(
                          messagePreview(last),
                          style: t.sub,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: PdlSpacing.chipGap),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: <Widget>[
                    if (at != null)
                      Text(
                        _isToday(at)
                            ? AppFormatters.formatTime(at)
                            : AppFormatters.formatDayMonth(at),
                        style: t.xs.copyWith(color: c.textDimmed),
                      ),
                    if (unread) ...<Widget>[
                      const SizedBox(height: PdlSpacing.badgeGap),
                      Semantics(
                        label: 'messages.unreadCount'.plural(
                          conversation.unread,
                        ),
                        excludeSemantics: true,
                        child: UnreadPill(
                          unread: conversation.followed
                              ? conversation.unread
                              : null,
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

bool _isToday(DateTime at) => DateUtils.isSameDay(
  AppFormatters.toDisplayTime(at),
  AppFormatters.displayNow(),
);
