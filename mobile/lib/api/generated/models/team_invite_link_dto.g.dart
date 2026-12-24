// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_invite_link_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamInviteLinkDto _$TeamInviteLinkDtoFromJson(Map<String, dynamic> json) =>
    _TeamInviteLinkDto(
      active: json['active'] as bool,
      url: json['url'] as String?,
      expiresAt: json['expiresAt'] as String?,
    );

Map<String, dynamic> _$TeamInviteLinkDtoToJson(_TeamInviteLinkDto instance) =>
    <String, dynamic>{
      'active': instance.active,
      'url': instance.url,
      'expiresAt': instance.expiresAt,
    };
