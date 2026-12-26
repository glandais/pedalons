// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'roll_call_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RollCallRequest _$RollCallRequestFromJson(Map<String, dynamic> json) =>
    _RollCallRequest(
      marks: (json['marks'] as List<dynamic>)
          .map((e) => RollCallMark.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$RollCallRequestToJson(_RollCallRequest instance) =>
    <String, dynamic>{'marks': instance.marks.map((e) => e.toJson()).toList()};
