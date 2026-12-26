// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'moderation_quote_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ModerationQuoteDto _$ModerationQuoteDtoFromJson(Map<String, dynamic> json) =>
    _ModerationQuoteDto(
      authorName: json['authorName'] as String,
      sentAt: json['sentAt'] as String,
      reported: json['reported'] as bool,
      text: json['text'] as String?,
    );

Map<String, dynamic> _$ModerationQuoteDtoToJson(_ModerationQuoteDto instance) =>
    <String, dynamic>{
      'authorName': instance.authorName,
      'sentAt': instance.sentAt,
      'reported': instance.reported,
      'text': instance.text,
    };
