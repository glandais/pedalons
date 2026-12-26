// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_notifications_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ConversationNotificationsRequest _$ConversationNotificationsRequestFromJson(
  Map<String, dynamic> json,
) => _ConversationNotificationsRequest(
  level: json['level'] as String?,
  mutedUntil: json['mutedUntil'] as String?,
);

Map<String, dynamic> _$ConversationNotificationsRequestToJson(
  _ConversationNotificationsRequest instance,
) => <String, dynamic>{
  'level': instance.level,
  'mutedUntil': instance.mutedUntil,
};
