import 'package:easy_localization/easy_localization.dart';

import '../../../api/generated/export.dart';
import '../../rides/domain/group_title.dart';

/// « Groupe B », ou « Discussion de la sortie ».
String conversationTitle(ConversationDto conversation) {
  if (conversation.groupId == null) return 'messages.ride.title'.tr();
  final String? name = conversation.groupName;
  return name == null ? 'messages.ride.deletedGroup'.tr() : groupLabel(name);
}

/// Le titre d'une conversation là où sa sortie n'est pas à l'écran : la
/// liste, l'écran de la conversation.
String conversationFullTitle(ConversationDto conversation) =>
    conversation.groupId == null
    ? conversation.rideName
    : '${conversationTitle(conversation)} · ${conversation.rideName}';

/// Qui lit ce qu'on s'apprête à écrire : toujours dit, au-dessus du champ.
/// [group] nul : toute l'équipe.
String readersLabel(String? group, int? readerCount) {
  final int count = readerCount ?? 0;
  if (group == null) {
    return count > 0
        ? 'messages.readers.teamCount'.plural(count)
        : 'messages.readers.team'.tr();
  }
  final Map<String, String> args = <String, String>{'group': group};
  return count > 0
      ? 'messages.readers.groupCount'.plural(count, namedArgs: args)
      : 'messages.readers.group'.tr(namedArgs: args);
}

/// Ce qu'on lit d'un message : son texte, ou pourquoi il n'est pas montré. Un
/// motif que cette version ne connaît pas se lit « masqué ».
String messageText(MessageDto message) {
  final String? mask = message.mask;
  if (mask == null) return message.text ?? '';
  final MessageMask known = MessageMask.fromJson(mask);
  return 'messages.mask.${(known == MessageMask.$unknown ? MessageMask.hidden : known).toJson()}'
      .tr();
}

/// « Léa : On part de la gare ? », sur une ligne.
String messagePreview(MessageDto message) {
  final String? author = message.author?.displayName;
  final String text = messageText(message);
  return author == null ? text : '$author : $text';
}

/// Le nombre de non lus d'une pastille : au-delà de 99, le chiffre exact
/// n'apprend plus rien.
String unreadBadge(int unread) => unread > 99 ? '99+' : '$unread';
