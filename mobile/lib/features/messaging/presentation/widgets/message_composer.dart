import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';

/// La longueur que le serveur accepte (`MessageRequest.text`).
const int kMessageMaxLength = 5000;

/// Le champ d'écriture d'une conversation. Au-dessus, **toujours**, qui lira :
/// c'est ce qui évite d'écrire à toute l'équipe ce qu'on croyait dire à son
/// groupe.
class MessageComposer extends StatelessWidget {
  const MessageComposer({
    super.key,
    required this.controller,
    required this.focusNode,
    required this.readers,
    required this.hint,
    required this.onSend,
    this.notice,
    this.onCancelNotice,
    this.cancelKey,
    this.cancelLabel,
    this.busy = false,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final String readers;
  final String hint;

  /// Le texte, sans ses blancs autour ; jamais vide ni trop long.
  final ValueChanged<String> onSend;

  /// « Réponse à Léa », « Modification de votre message », et de quoi en
  /// sortir.
  final String? notice;
  final VoidCallback? onCancelNotice;
  final Key? cancelKey;
  final String? cancelLabel;

  /// Une correction est en route.
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final String? notice = this.notice;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.surface,
        border: Border(top: BorderSide(color: c.borderSubtle)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            PdlSpacing.section,
            PdlSpacing.chipGap,
            PdlSpacing.chipGap,
            PdlSpacing.chipGap,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              if (notice != null)
                Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        notice,
                        style: t.sub,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    IconButton(
                      key: cancelKey,
                      icon: Icon(PdlIcons.close, size: 20, color: c.textDimmed),
                      tooltip: cancelLabel,
                      constraints: const BoxConstraints.tightFor(
                        width: PdlMetrics.tapTarget,
                        height: PdlMetrics.tapTarget,
                      ),
                      padding: EdgeInsets.zero,
                      onPressed: onCancelNotice,
                    ),
                  ],
                ),
              Row(
                children: <Widget>[
                  Icon(PdlIcons.visibilityTeam, size: 14, color: c.textDimmed),
                  const SizedBox(width: PdlSpacing.badgeGap),
                  Expanded(
                    child: Text(
                      readers,
                      key: keys.messages.readers,
                      style: t.xs,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: PdlSpacing.badgeGap),
              ValueListenableBuilder<TextEditingValue>(
                valueListenable: controller,
                builder:
                    (BuildContext context, TextEditingValue value, Widget? _) {
                      final String text = value.text.trim();
                      final bool tooLong = text.length > kMessageMaxLength;
                      final bool ready = text.isNotEmpty && !tooLong && !busy;
                      return Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: <Widget>[
                          Expanded(
                            child: TextField(
                              key: keys.messages.field,
                              controller: controller,
                              focusNode: focusNode,
                              minLines: 1,
                              maxLines: 6,
                              textCapitalization: TextCapitalization.sentences,
                              keyboardType: TextInputType.multiline,
                              decoration: InputDecoration(
                                hintText: hint,
                                errorText: tooLong
                                    ? 'messages.form.tooLong'.tr(
                                        namedArgs: <String, String>{
                                          'max': '$kMessageMaxLength',
                                        },
                                      )
                                    : null,
                              ),
                            ),
                          ),
                          IconButton(
                            key: keys.messages.sendButton,
                            icon: Icon(
                              PdlIcons.send,
                              size: 22,
                              color: ready ? c.primary : c.disabledText,
                            ),
                            tooltip: 'messages.form.submit'.tr(),
                            constraints: const BoxConstraints.tightFor(
                              width: PdlMetrics.tapTarget,
                              height: PdlMetrics.tapTarget,
                            ),
                            padding: EdgeInsets.zero,
                            onPressed: ready ? () => onSend(text) : null,
                          ),
                        ],
                      );
                    },
              ),
            ],
          ),
        ),
      ),
    );
  }
}
