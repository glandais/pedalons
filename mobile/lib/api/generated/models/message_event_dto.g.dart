// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_event_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_MessageEventDto _$MessageEventDtoFromJson(Map<String, dynamic> json) =>
    _MessageEventDto(
      conversationId: json['conversationId'] as String,
      rev: (json['rev'] as num?)?.toInt(),
    );

Map<String, dynamic> _$MessageEventDtoToJson(_MessageEventDto instance) =>
    <String, dynamic>{
      'conversationId': instance.conversationId,
      'rev': instance.rev,
    };
