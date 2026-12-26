// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messages_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_MessagesResponse _$MessagesResponseFromJson(Map<String, dynamic> json) =>
    _MessagesResponse(
      reset: json['reset'] as bool,
      rev: (json['rev'] as num).toInt(),
      firstSeq: (json['firstSeq'] as num).toInt(),
      lastSeq: (json['lastSeq'] as num).toInt(),
      messages: (json['messages'] as List<dynamic>)
          .map((e) => MessageDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$MessagesResponseToJson(_MessagesResponse instance) =>
    <String, dynamic>{
      'reset': instance.reset,
      'rev': instance.rev,
      'firstSeq': instance.firstSeq,
      'lastSeq': instance.lastSeq,
      'messages': instance.messages.map((e) => e.toJson()).toList(),
    };
