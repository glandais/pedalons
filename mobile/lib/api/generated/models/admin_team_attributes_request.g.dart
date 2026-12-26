// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_team_attributes_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminTeamAttributesRequest _$AdminTeamAttributesRequestFromJson(
  Map<String, dynamic> json,
) => _AdminTeamAttributesRequest(
  tier: json['tier'] as String?,
  tierNote: json['tierNote'] as String?,
  messagingEnabled: json['messagingEnabled'] as bool?,
);

Map<String, dynamic> _$AdminTeamAttributesRequestToJson(
  _AdminTeamAttributesRequest instance,
) => <String, dynamic>{
  'tier': instance.tier,
  'tierNote': instance.tierNote,
  'messagingEnabled': instance.messagingEnabled,
};
