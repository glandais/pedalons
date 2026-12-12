// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'json_web_key_set_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_JsonWebKeySetDto _$JsonWebKeySetDtoFromJson(Map<String, dynamic> json) =>
    _JsonWebKeySetDto(
      keys: (json['keys'] as List<dynamic>)
          .map((e) => JsonWebKeyDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$JsonWebKeySetDtoToJson(_JsonWebKeySetDto instance) =>
    <String, dynamic>{'keys': instance.keys.map((e) => e.toJson()).toList()};
