import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../../comments/presentation/widgets/comment_text.dart';
import '../../domain/pending_message.dart';
import '../messaging_labels.dart';

const double _avatar = 32;

/// Un message d'une conversation : à droite les siens, à gauche ceux des
/// autres, avec leur auteur en tête d'une suite.
class MessageTile extends StatelessWidget {
  MessageTile({
    required this.message,
    required this.isOwn,
    required this.followsOn,
    this.answered,
    this.onMore,
  }) : super(key: keys.messages.message(message.seq));

  final MessageDto message;
  final bool isOwn;

  /// La même personne que juste avant : ni son visage ni son nom de nouveau.
  final bool followsOn;

  /// Le message auquel celui-ci répond, quand l'app le tient.
  final MessageDto? answered;

  /// Le menu `⋯` ; nul quand rien n'y serait proposé.
  final VoidCallback? onMore;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final PublicUserDto? author = message.author;
    final String name = author?.displayName ?? '';
    final DateTime? at = DateTime.tryParse(message.createdAt);
    final MessageDto? answered = this.answered;

    final Widget bubble = _Bubble(
      own: isOwn,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          if (message.replyToSeq != null)
            Container(
              margin: const EdgeInsets.only(bottom: PdlSpacing.badgeGap),
              padding: const EdgeInsets.only(left: PdlSpacing.chipGap),
              decoration: BoxDecoration(
                border: Border(left: BorderSide(color: c.border, width: 2)),
              ),
              child: Text(
                answered == null
                    ? 'messages.reply.older'.tr()
                    : messagePreview(answered),
                style: t.xs,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          if (message.mask == null)
            CommentText(message.text ?? '', style: t.body)
          else
            Text(
              messageText(message),
              style: t.sub.copyWith(fontStyle: FontStyle.italic),
            ),
          if (message.editedAt != null && message.mask == null)
            Text('messages.edited'.tr(), style: t.xs),
        ],
      ),
    );

    return Padding(
      padding: EdgeInsets.only(
        top: followsOn ? PdlSpacing.badgeGap : PdlSpacing.sectionTightV,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: isOwn
            ? MainAxisAlignment.end
            : MainAxisAlignment.start,
        children: <Widget>[
          if (!isOwn)
            SizedBox(
              width: _avatar + PdlSpacing.chipGap,
              child: followsOn || author == null
                  ? null
                  : Align(
                      alignment: Alignment.topLeft,
                      child: PdlAvatar(
                        name: name,
                        imageUrl: author.avatarUrl,
                        size: _avatar,
                      ),
                    ),
            ),
          Flexible(
            child: Column(
              crossAxisAlignment: isOwn
                  ? CrossAxisAlignment.end
                  : CrossAxisAlignment.start,
              children: <Widget>[
                if (!followsOn)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 2),
                    child: Text.rich(
                      TextSpan(
                        style: t.xs,
                        children: <InlineSpan>[
                          if (!isOwn && name.isNotEmpty)
                            TextSpan(
                              text: '$name · ',
                              style: t.xs.copyWith(
                                color: c.text,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          if (at != null)
                            TextSpan(text: AppFormatters.formatTime(at)),
                        ],
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    if (isOwn)
                      _more(context, name)
                    else
                      Flexible(child: bubble),
                    if (isOwn)
                      Flexible(child: bubble)
                    else
                      _more(context, name),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// La place est gardée sans menu : les bulles s'alignent.
  Widget _more(BuildContext context, String name) {
    if (onMore == null) return const SizedBox(width: PdlMetrics.tapTarget);
    return IconButton(
      key: keys.messages.moreButton(message.seq),
      icon: Icon(PdlIcons.more, size: 20, color: context.pdl.textDimmed),
      tooltip: isOwn
          ? 'messages.actions.ariaLabelOwn'.tr()
          : 'messages.actions.ariaLabel'.tr(
              namedArgs: <String, String>{'name': name},
            ),
      constraints: const BoxConstraints.tightFor(
        width: PdlMetrics.tapTarget,
        height: PdlMetrics.tapTarget,
      ),
      padding: EdgeInsets.zero,
      onPressed: onMore,
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.own, required this.child});

  final bool own;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(
      horizontal: PdlSpacing.cardTight,
      vertical: PdlSpacing.chipGap,
    ),
    decoration: BoxDecoration(
      color: own ? context.pdl.primarySoft : context.pdl.surfaceRaised,
      border: own ? null : Border.all(color: context.pdl.borderSubtle),
      borderRadius: PdlRadii.cardAll,
    ),
    child: child,
  );
}

/// Un message que le serveur n'a pas confirmé : en route, retenu par le
/// réseau, ou refusé.
class PendingMessageTile extends StatelessWidget {
  const PendingMessageTile({
    super.key,
    required this.message,
    required this.onRetry,
    required this.onDiscard,
  });

  final PendingMessage message;
  final VoidCallback onRetry;
  final VoidCallback onDiscard;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool failed = message.status == PendingStatus.failed;

    return Padding(
      padding: const EdgeInsets.only(top: PdlSpacing.sectionTightV),
      child: Column(
        key: keys.messages.pending,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(left: PdlMetrics.tapTarget),
            child: _Bubble(
              own: true,
              child: Text(
                message.text,
                style: t.body.copyWith(color: c.textDimmed),
              ),
            ),
          ),
          const SizedBox(height: 2),
          Semantics(
            liveRegion: true,
            child: Text(
              switch (message.status) {
                PendingStatus.sending => 'messages.pending.sending'.tr(),
                PendingStatus.waiting => 'messages.pending.waiting'.tr(),
                PendingStatus.failed =>
                  message.error ?? 'messages.pending.expired'.tr(),
              },
              textAlign: TextAlign.end,
              style: failed ? t.xs.copyWith(color: c.dangerOnSoft) : t.xs,
            ),
          ),
          if (message.status != PendingStatus.sending)
            Wrap(
              alignment: WrapAlignment.end,
              children: <Widget>[
                PdlButton(
                  key: keys.messages.discardButton,
                  label: 'messages.pending.discard'.tr(),
                  variant: PdlButtonVariant.text,
                  size: PdlButtonSize.sm,
                  onPressed: onDiscard,
                ),
                PdlButton(
                  key: keys.messages.retryButton,
                  label: 'messages.pending.retry'.tr(),
                  variant: PdlButtonVariant.text,
                  size: PdlButtonSize.sm,
                  onPressed: onRetry,
                ),
              ],
            ),
        ],
      ),
    );
  }
}
