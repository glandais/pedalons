// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'json_web_key_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_JsonWebKeyDto _$JsonWebKeyDtoFromJson(Map<String, dynamic> json) =>
    _JsonWebKeyDto(
      kty: json['kty'] as String,
      use: json['use'] as String,
      alg: json['alg'] as String,
      kid: json['kid'] as String,
      n: json['n'] as String,
      e: json['e'] as String,
    );

Map<String, dynamic> _$JsonWebKeyDtoToJson(_JsonWebKeyDto instance) =>
    <String, dynamic>{
      'kty': instance.kty,
      'use': instance.use,
      'alg': instance.alg,
      'kid': instance.kid,
      'n': instance.n,
      'e': instance.e,
    };
