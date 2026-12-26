// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'roll_call_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RollCallDto _$RollCallDtoFromJson(Map<String, dynamic> json) => _RollCallDto(
  people: (json['people'] as List<dynamic>)
      .map((e) => RollCallPersonDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  presentCount: (json['presentCount'] as num).toInt(),
  closesAt: json['closesAt'] as String,
);

Map<String, dynamic> _$RollCallDtoToJson(_RollCallDto instance) =>
    <String, dynamic>{
      'people': instance.people.map((e) => e.toJson()).toList(),
      'presentCount': instance.presentCount,
      'closesAt': instance.closesAt,
    };
