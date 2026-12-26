import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/lists/list_states.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../../auth/domain/auth_state.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../moderation/presentation/moderation_menu.dart';
import '../../../profile/presentation/widgets/confirm_sheet.dart';
import '../../domain/pending_message.dart';
import '../../domain/thread.dart';
import '../../providers/drafts_provider.dart';
import '../../providers/messaging_signals.dart';
import '../../providers/outbox_provider.dart';
import '../../providers/thread_provider.dart';
import '../messaging_labels.dart';
import 'message_composer.dart';
import 'message_tile.dart';

/// Les messages d'une personne à moins de ce délai se lisent d'un bloc.
const Duration _followsOn = Duration(minutes: 5);

/// Aussi longtemps que le serveur accepte une correction
/// (`MessageService.EDIT_WINDOW`).
const Duration _editWindow = Duration(minutes: 15);

/// À moins de ceci de la fin, on suit la conversation : un nouveau message y
/// laisse. Au-delà on relit, et la lecture ne bouge pas.
const double _atEnd = 48;

/// La conversation n'est plus lisible, ou ne l'a jamais été.
class ConversationNoAccess extends StatelessWidget {
  const ConversationNoAccess({super.key});

  @override
  Widget build(BuildContext context) => Center(
    child: PdlEmptyState(
      key: keys.messages.noAccess,
      variant: PdlEmptyVariant.notFound,
      icon: PdlIcons.visibilityTeam,
      title: 'messages.notFound.title'.tr(),
      message: 'messages.noAccess'.tr(),
    ),
  );
}

/// Les messages d'une conversation, et le champ pour y écrire.
class ConversationView extends ConsumerStatefulWidget {
  const ConversationView({super.key, required this.conversation});

  final ConversationDto conversation;

  @override
  ConsumerState<ConversationView> createState() => _ConversationViewState();
}

class _ConversationViewState extends ConsumerState<ConversationView> {
  final ScrollController _scroll = ScrollController();
  final FocusNode _focus = FocusNode();
  final _KeepPlace _keepPlace = _KeepPlace();
  late final ScrollPhysics _physics = AlwaysScrollableScrollPhysics(
    parent: _KeepPlacePhysics(_keepPlace),
  );
  late final AppLifecycleListener _lifecycle;
  late final TextEditingController _text;

  /// Prise une fois : le brouillon se garde aussi en quittant l'écran.
  late final Map<String, String> _drafts = ref.read(messageDraftsProvider);

  /// Où la lecture en était en arrivant : le trait « Nouveaux messages » ne
  /// bouge pas pendant qu'on lit.
  late final int _readOnArrival = widget.conversation.lastReadSeq;
  late int _marked = widget.conversation.lastReadSeq;

  MessageDto? _replyTo;
  MessageDto? _editing;
  bool _savingEdit = false;
  bool _loadingOlder = false;

  /// La fin de ce qui était affiché au dernier passage.
  int _shownEnd = 0;

  /// Des messages sont arrivés plus bas pendant qu'on relisait.
  bool _newBelow = false;

  String get _id => widget.conversation.id;

  @override
  void initState() {
    super.initState();
    _text = TextEditingController(text: _drafts[_id]);
    _scroll.addListener(_onScroll);
    _lifecycle = AppLifecycleListener(onResume: _markIfRead);
  }

  @override
  void dispose() {
    if (_editing == null) _keepDraft();
    _lifecycle.dispose();
    _scroll.dispose();
    _focus.dispose();
    _text.dispose();
    super.dispose();
  }

  void _keepDraft() {
    if (_text.text.trim().isEmpty) {
      _drafts.remove(_id);
    } else {
      _drafts[_id] = _text.text;
    }
  }

  bool get _isAtEnd => !_scroll.hasClients || _scroll.position.pixels <= _atEnd;

  void _onScroll() {
    if (!_isAtEnd) return;
    if (_newBelow) setState(() => _newBelow = false);
    _markIfRead();
  }

  /// Lu : à l'écran, à la fin, l'app au premier plan.
  void _markIfRead() {
    if (!mounted || !_isAtEnd || !appInForeground) return;
    if (!(ModalRoute.of(context)?.isCurrent ?? true)) return;
    final MessageThread? thread = ref.read(threadProvider(_id)).value;
    final int last = thread?.messages.lastOrNull?.seq ?? 0;
    if (last <= _marked) return;
    final int before = _marked;
    _marked = last;
    unawaited(
      ref.read(threadProvider(_id).notifier).markRead(last).then((bool done) {
        if (!done && mounted && _marked == last) _marked = before;
      }),
    );
  }

  void _toEnd() {
    if (!_scroll.hasClients) return;
    _scroll.jumpTo(0);
  }

  Future<void> _loadOlder() async {
    if (_loadingOlder) return;
    setState(() => _loadingOlder = true);
    try {
      await ref.read(threadProvider(_id).notifier).loadOlder();
    } catch (error, stackTrace) {
      _say(getErrorMessage(error, stackTrace));
    } finally {
      if (mounted) setState(() => _loadingOlder = false);
    }
  }

  void _say(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _submit(String text) async {
    final MessageDto? editing = _editing;
    if (editing == null) {
      ref
          .read(outboxProvider.notifier)
          .send(_id, text, replyToSeq: _replyTo?.seq);
      _text.clear();
      _keepDraft();
      setState(() => _replyTo = null);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _toEnd();
      });
      return;
    }
    setState(() => _savingEdit = true);
    try {
      await ref.read(threadProvider(_id).notifier).edit(editing.id, text);
      if (mounted) _stopEditing();
    } catch (error, stackTrace) {
      _say(getErrorMessage(error, stackTrace));
    } finally {
      if (mounted) setState(() => _savingEdit = false);
    }
  }

  void _startEditing(MessageDto message) {
    // Ce qui était commencé revient une fois la correction finie.
    _keepDraft();
    _text.text = message.text ?? '';
    setState(() {
      _editing = message;
      _replyTo = null;
    });
    _focus.requestFocus();
  }

  void _stopEditing() {
    _text.text = _drafts[_id] ?? '';
    setState(() => _editing = null);
  }

  @override
  Widget build(BuildContext context) {
    final ConversationDto conversation = widget.conversation;
    final AsyncValue<MessageThread> query = ref.watch(threadProvider(_id));
    if (isAccessRefused(query.error)) return const ConversationNoAccess();
    final MessageThread? thread = query.value;
    final List<PendingMessage> pending = <PendingMessage>[
      for (final PendingMessage m in ref.watch(outboxProvider))
        if (m.conversationId == _id) m,
    ];
    // Redevenu l'écran du dessus, ce qui est arrivé entre-temps est lu.
    ModalRoute.isCurrentOf(context);

    final int end = (thread?.lastSeq ?? 0) + pending.length;
    if (end != _shownEnd) {
      final bool first = _shownEnd == 0;
      _shownEnd = end;
      if (!first && !_isAtEnd) {
        _keepPlace.armed = true;
        _newBelow = true;
      }
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _markIfRead());

    final String? group = conversation.groupId == null
        ? null
        : conversationTitle(conversation);
    final MessageDto? replyTo = _replyTo;

    return Column(
      children: <Widget>[
        Expanded(
          child: thread == null
              ? query.hasError && !query.isLoading
                    ? Center(
                        child: ListLoadError(
                          error: query.error!,
                          onRetry: () => ref.invalidate(threadProvider(_id)),
                        ),
                      )
                    : const Align(
                        alignment: Alignment.topCenter,
                        child: SingleChildScrollView(
                          child: PdlSkeletonCardList(
                            variant: PdlSkeletonCardVariant.person,
                            count: 5,
                          ),
                        ),
                      )
              : _messages(context, thread, pending),
        ),
        if (conversation.canWrite)
          MessageComposer(
            controller: _text,
            focusNode: _focus,
            readers: readersLabel(group, conversation.readerCount),
            hint: _editing != null
                ? 'messages.edit.label'.tr()
                : group == null
                ? 'messages.form.toRide'.tr()
                : 'messages.form.toGroup'.tr(
                    namedArgs: <String, String>{'group': group},
                  ),
            onSend: (String text) => unawaited(_submit(text)),
            busy: _savingEdit,
            notice: _editing != null
                ? 'messages.edit.title'.tr()
                : replyTo == null
                ? null
                : 'messages.reply.to'.tr(
                    namedArgs: <String, String>{
                      'name': replyTo.author?.displayName ?? '',
                    },
                  ),
            cancelKey: _editing != null
                ? keys.messages.cancelEditButton
                : keys.messages.cancelReplyButton,
            cancelLabel: _editing != null
                ? 'messages.edit.cancel'.tr()
                : 'messages.reply.cancel'.tr(),
            onCancelNotice: _editing != null
                ? _stopEditing
                : () => setState(() => _replyTo = null),
          )
        else
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.all(PdlSpacing.section),
              child: Text(
                conversation.state == ConversationState.open.toJson()
                    ? 'messages.closed.over'.tr()
                    : 'messages.closed.byOrganizers'.tr(),
                key: keys.messages.closed,
                style: context.pdlText.sub,
              ),
            ),
          ),
      ],
    );
  }

  Widget _messages(
    BuildContext context,
    MessageThread thread,
    List<PendingMessage> pending,
  ) {
    if (thread.messages.isEmpty && pending.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(PdlSpacing.section),
          child: Text(
            'messages.empty.thread'.tr(),
            style: context.pdlText.sub,
            textAlign: TextAlign.center,
          ),
        ),
      );
    }

    final String? userId = ref.watch(
      authProvider.select((AuthState s) => s.user?.id),
    );
    final Map<int, MessageDto> bySeq = <int, MessageDto>{
      for (final MessageDto m in thread.messages) m.seq: m,
    };
    final List<Widget> lines = <Widget>[
      if (thread.hasOlder)
        Center(
          child: PdlButton(
            key: keys.messages.loadOlderButton,
            label: 'messages.loadOlder'.tr(),
            variant: PdlButtonVariant.text,
            size: PdlButtonSize.sm,
            loading: _loadingOlder,
            onPressed: _loadOlder,
          ),
        ),
    ];
    MessageDto? before;
    for (final MessageDto message in thread.messages) {
      final DateTime at = DateTime.parse(message.createdAt);
      final DateTime? beforeAt = before == null
          ? null
          : DateTime.parse(before.createdAt);
      final bool newDay = beforeAt == null || !_sameDay(beforeAt, at);
      final bool own = userId != null && message.author?.id == userId;
      final bool firstUnread =
          _readOnArrival > 0 &&
          message.seq > _readOnArrival &&
          (before == null || before.seq <= _readOnArrival) &&
          !own;
      if (newDay) lines.add(_DayLine(at: at));
      if (firstUnread) lines.add(const _UnreadLine());
      lines.add(
        MessageTile(
          message: message,
          isOwn: own,
          followsOn:
              !newDay &&
              !firstUnread &&
              before?.author != null &&
              before!.author!.id == message.author?.id &&
              at.difference(beforeAt) < _followsOn,
          answered: bySeq[message.replyToSeq],
          onMore: _menuOf(message, own: own),
        ),
      );
      before = message;
    }
    for (final PendingMessage message in pending) {
      lines.add(
        PendingMessageTile(
          key: ValueKey<String>(message.clientId),
          message: message,
          onRetry: () => ref.read(outboxProvider.notifier).retry(message),
          onDiscard: () => ref.read(outboxProvider.notifier).discard(message),
        ),
      );
    }

    return Stack(
      children: <Widget>[
        // Du bas vers le haut : on arrive sur le dernier message, et une page
        // plus ancienne se pose au-dessus sans rien déplacer. Une colonne et
        // non une liste paresseuse : [_KeepPlacePhysics] a besoin de hauteurs
        // exactes, et l'app ne tient que les pages demandées.
        Positioned.fill(
          child: SingleChildScrollView(
            key: keys.messages.thread,
            controller: _scroll,
            physics: _physics,
            reverse: true,
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: const EdgeInsets.symmetric(
              horizontal: PdlSpacing.section,
              vertical: PdlSpacing.sectionTightV,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: lines,
            ),
          ),
        ),
        if (_newBelow)
          Positioned(
            left: 0,
            right: 0,
            bottom: PdlSpacing.chipGap,
            child: Center(
              child: PdlButton(
                key: keys.messages.toEndButton,
                label: 'messages.unreadFromHere'.tr(),
                icon: PdlIcons.arrowDown,
                size: PdlButtonSize.sm,
                pill: true,
                onPressed: _toEnd,
              ),
            ),
          ),
      ],
    );
  }

  /// Le menu `⋯`, ou nul quand il serait vide.
  VoidCallback? _menuOf(MessageDto message, {required bool own}) {
    final ConversationDto conversation = widget.conversation;
    final bool masked = message.mask != null;
    final bool canReply = conversation.canWrite && !masked;
    final bool canEdit =
        own &&
        canReply &&
        DateTime.now().difference(DateTime.parse(message.createdAt)) <
            _editWindow;
    final bool canDelete =
        message.mask != MessageMask.deleted.toJson() &&
        (own || conversation.canModerate);
    final bool canReport = !own && !masked;
    if (!canReply && !canEdit && !canDelete && !canReport) return null;
    final PublicUserDto? author = message.author;

    return () {
      _focus.unfocus();
      unawaited(
        showModerationMenu(
          context,
          subject: ModerationSubject(
            teamSlug: conversation.teamSlug,
            type: ReportTargetType.message,
            id: message.id,
            teamName: conversation.teamName,
          ),
          canReport: canReport,
          blockUserId: canReport ? author?.id : null,
          blockUserName: canReport ? author?.displayName : null,
          onDelete: canDelete ? () => _delete(message) : null,
          leading: <ModerationMenuEntry>[
            if (canReply)
              ModerationMenuEntry(
                key: keys.messages.replyAction,
                icon: PdlIcons.reply,
                title: 'messages.actions.reply'.tr(),
                onSelected: () async {
                  if (_editing != null) _stopEditing();
                  setState(() => _replyTo = message);
                  _focus.requestFocus();
                },
              ),
            if (canEdit)
              ModerationMenuEntry(
                key: keys.messages.editAction,
                icon: PdlIcons.edit,
                title: 'messages.actions.edit'.tr(),
                onSelected: () async => _startEditing(message),
              ),
          ],
        ),
      );
    };
  }

  Future<void> _delete(MessageDto message) async {
    final bool confirmed = await confirmDestructive(
      context,
      title: 'messages.confirmDelete.title'.tr(),
      message: 'messages.confirmDelete.message'.tr(),
      confirmLabel: 'common.delete'.tr(),
    );
    if (!confirmed || !mounted) return;
    try {
      await ref.read(threadProvider(_id).notifier).delete(message.id);
    } catch (error, stackTrace) {
      _say(getErrorMessage(error, stackTrace));
    }
  }
}

bool _sameDay(DateTime a, DateTime b) => DateUtils.isSameDay(
  AppFormatters.toDisplayTime(a),
  AppFormatters.toDisplayTime(b),
);

class _DayLine extends StatelessWidget {
  const _DayLine({required this.at});

  final DateTime at;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: PdlSpacing.section),
    child: Text(
      DateUtils.isSameDay(
            AppFormatters.toDisplayTime(at),
            AppFormatters.displayNow(),
          )
          ? 'messages.today'.tr()
          : AppFormatters.formatLongDateWithoutWeekday(at),
      textAlign: TextAlign.center,
      style: context.pdlText.xs.copyWith(fontWeight: FontWeight.w600),
    ),
  );
}

class _UnreadLine extends StatelessWidget {
  const _UnreadLine();

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    return Padding(
      padding: const EdgeInsets.only(top: PdlSpacing.section),
      child: Row(
        children: <Widget>[
          Expanded(child: Divider(color: c.primary)),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.chipGap),
            child: Text(
              'messages.unreadFromHere'.tr(),
              style: context.pdlText.xs.copyWith(color: c.primaryOnSoft),
            ),
          ),
          Expanded(child: Divider(color: c.primary)),
        ],
      ),
    );
  }
}

class _KeepPlace {
  /// Des messages arrivent en bas pendant qu'on relit : la prochaine mise en
  /// page garde les lignes sous les yeux.
  bool armed = false;
}

/// La vue part du bas : un message qui s'y ajoute pousserait ce qu'on relit.
class _KeepPlacePhysics extends ScrollPhysics {
  const _KeepPlacePhysics(this.place, {super.parent});

  final _KeepPlace place;

  @override
  _KeepPlacePhysics applyTo(ScrollPhysics? ancestor) =>
      _KeepPlacePhysics(place, parent: buildParent(ancestor));

  @override
  double adjustPositionForNewDimensions({
    required ScrollMetrics oldPosition,
    required ScrollMetrics newPosition,
    required bool isScrolling,
    required double velocity,
  }) {
    final double position = super.adjustPositionForNewDimensions(
      oldPosition: oldPosition,
      newPosition: newPosition,
      isScrolling: isScrolling,
      velocity: velocity,
    );
    if (!place.armed) return position;
    place.armed = false;
    return position + newPosition.maxScrollExtent - oldPosition.maxScrollExtent;
  }
}
