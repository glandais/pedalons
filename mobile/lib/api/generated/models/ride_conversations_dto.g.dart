// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_conversations_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideConversationsDto _$RideConversationsDtoFromJson(
  Map<String, dynamic> json,
) => _RideConversationsDto(
  canOpenDiscussion: json['canOpenDiscussion'] as bool,
  readerCount: (json['readerCount'] as num).toInt(),
  groups: (json['groups'] as List<dynamic>)
      .map((e) => GroupConversationDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  discussion: json['discussion'] == null
      ? null
      : ConversationDto.fromJson(json['discussion'] as Map<String, dynamic>),
);

Map<String, dynamic> _$RideConversationsDtoToJson(
  _RideConversationsDto instance,
) => <String, dynamic>{
  'canOpenDiscussion': instance.canOpenDiscussion,
  'readerCount': instance.readerCount,
  'groups': instance.groups.map((e) => e.toJson()).toList(),
  'discussion': instance.discussion?.toJson(),
};
