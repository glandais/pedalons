// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ConversationListResponse _$ConversationListResponseFromJson(
  Map<String, dynamic> json,
) => _ConversationListResponse(
  available: json['available'] as bool,
  unread: (json['unread'] as num).toInt(),
  otherUnread: json['otherUnread'] as bool,
  items: (json['items'] as List<dynamic>)
      .map((e) => ConversationDto.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ConversationListResponseToJson(
  _ConversationListResponse instance,
) => <String, dynamic>{
  'available': instance.available,
  'unread': instance.unread,
  'otherUnread': instance.otherUnread,
  'items': instance.items.map((e) => e.toJson()).toList(),
};
