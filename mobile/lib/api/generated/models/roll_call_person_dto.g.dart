// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'roll_call_person_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RollCallPersonDto _$RollCallPersonDtoFromJson(Map<String, dynamic> json) =>
    _RollCallPersonDto(
      user: PublicUserDto.fromJson(json['user'] as Map<String, dynamic>),
      present: json['present'] as bool,
    );

Map<String, dynamic> _$RollCallPersonDtoToJson(_RollCallPersonDto instance) =>
    <String, dynamic>{
      'user': instance.user.toJson(),
      'present': instance.present,
    };
