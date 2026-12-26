// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'conversation_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ConversationDto _$ConversationDtoFromJson(Map<String, dynamic> json) =>
    _ConversationDto(
      id: json['id'] as String,
      teamSlug: json['teamSlug'] as String,
      teamName: json['teamName'] as String,
      rideSlug: json['rideSlug'] as String,
      rideName: json['rideName'] as String,
      rideDateTime: json['rideDateTime'] as String,
      audience: json['audience'] as String,
      state: json['state'] as String,
      canWrite: json['canWrite'] as bool,
      canModerate: json['canModerate'] as bool,
      lastSeq: (json['lastSeq'] as num).toInt(),
      lastRev: (json['lastRev'] as num).toInt(),
      lastReadSeq: (json['lastReadSeq'] as num).toInt(),
      unread: (json['unread'] as num).toInt(),
      followed: json['followed'] as bool,
      notifyLevel: json['notifyLevel'] as String,
      groupId: json['groupId'] as String?,
      groupName: json['groupName'] as String?,
      readerCount: (json['readerCount'] as num?)?.toInt(),
      mutedUntil: json['mutedUntil'] as String?,
      lastMessageAt: json['lastMessageAt'] as String?,
      lastMessage: json['lastMessage'] == null
          ? null
          : MessageDto.fromJson(json['lastMessage'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ConversationDtoToJson(_ConversationDto instance) =>
    <String, dynamic>{
      'id': instance.id,
      'teamSlug': instance.teamSlug,
      'teamName': instance.teamName,
      'rideSlug': instance.rideSlug,
      'rideName': instance.rideName,
      'rideDateTime': instance.rideDateTime,
      'audience': instance.audience,
      'state': instance.state,
      'canWrite': instance.canWrite,
      'canModerate': instance.canModerate,
      'lastSeq': instance.lastSeq,
      'lastRev': instance.lastRev,
      'lastReadSeq': instance.lastReadSeq,
      'unread': instance.unread,
      'followed': instance.followed,
      'notifyLevel': instance.notifyLevel,
      'groupId': instance.groupId,
      'groupName': instance.groupName,
      'readerCount': instance.readerCount,
      'mutedUntil': instance.mutedUntil,
      'lastMessageAt': instance.lastMessageAt,
      'lastMessage': instance.lastMessage?.toJson(),
    };
