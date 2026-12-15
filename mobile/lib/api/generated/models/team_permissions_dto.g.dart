// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_permissions_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamPermissionsDto _$TeamPermissionsDtoFromJson(Map<String, dynamic> json) =>
    _TeamPermissionsDto(
      canCreateRide: json['canCreateRide'] as bool,
      canCreateTrip: json['canCreateTrip'] as bool,
      canCreateRoute: json['canCreateRoute'] as bool,
      canCreatePost: json['canCreatePost'] as bool,
      canCreateAd: json['canCreateAd'] as bool,
      canEditTeam: json['canEditTeam'] as bool,
    );

Map<String, dynamic> _$TeamPermissionsDtoToJson(_TeamPermissionsDto instance) =>
    <String, dynamic>{
      'canCreateRide': instance.canCreateRide,
      'canCreateTrip': instance.canCreateTrip,
      'canCreateRoute': instance.canCreateRoute,
      'canCreatePost': instance.canCreatePost,
      'canCreateAd': instance.canCreateAd,
      'canEditTeam': instance.canEditTeam,
    };
