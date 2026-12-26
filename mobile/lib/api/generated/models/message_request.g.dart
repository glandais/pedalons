// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_MessageRequest _$MessageRequestFromJson(Map<String, dynamic> json) =>
    _MessageRequest(
      clientId: json['clientId'] as String,
      text: json['text'] as String,
      replyToSeq: (json['replyToSeq'] as num?)?.toInt(),
    );

Map<String, dynamic> _$MessageRequestToJson(_MessageRequest instance) =>
    <String, dynamic>{
      'clientId': instance.clientId,
      'text': instance.text,
      'replyToSeq': instance.replyToSeq,
    };
