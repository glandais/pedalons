// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_place_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamPlaceDto _$TeamPlaceDtoFromJson(Map<String, dynamic> json) =>
    _TeamPlaceDto(
      id: json['id'] as String,
      name: json['name'] as String,
      startPlace: json['startPlace'] as bool,
      endPlace: json['endPlace'] as bool,
      address: json['address'] as String?,
      link: json['link'] as String?,
      geometry: json['geometry'] == null
          ? null
          : GeoJsonPoint.fromJson(json['geometry'] as Map<String, dynamic>),
      notes: json['notes'] as String?,
    );

Map<String, dynamic> _$TeamPlaceDtoToJson(_TeamPlaceDto instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'startPlace': instance.startPlace,
      'endPlace': instance.endPlace,
      'address': instance.address,
      'link': instance.link,
      'geometry': instance.geometry?.toJson(),
      'notes': instance.notes,
    };
