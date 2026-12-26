// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'group_conversation_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_GroupConversationDto _$GroupConversationDtoFromJson(
  Map<String, dynamic> json,
) => _GroupConversationDto(
  groupId: json['groupId'] as String,
  readable: json['readable'] as bool,
  canOpen: json['canOpen'] as bool,
  conversation: json['conversation'] == null
      ? null
      : ConversationDto.fromJson(json['conversation'] as Map<String, dynamic>),
  readerCount: (json['readerCount'] as num?)?.toInt(),
);

Map<String, dynamic> _$GroupConversationDtoToJson(
  _GroupConversationDto instance,
) => <String, dynamic>{
  'groupId': instance.groupId,
  'readable': instance.readable,
  'canOpen': instance.canOpen,
  'conversation': instance.conversation?.toJson(),
  'readerCount': instance.readerCount,
};
