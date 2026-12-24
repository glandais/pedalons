// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invite_link_preview_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_InviteLinkPreviewDto _$InviteLinkPreviewDtoFromJson(
  Map<String, dynamic> json,
) => _InviteLinkPreviewDto(
  teamName: json['teamName'] as String,
  teamSlug: json['teamSlug'] as String?,
);

Map<String, dynamic> _$InviteLinkPreviewDtoToJson(
  _InviteLinkPreviewDto instance,
) => <String, dynamic>{
  'teamName': instance.teamName,
  'teamSlug': instance.teamSlug,
};
