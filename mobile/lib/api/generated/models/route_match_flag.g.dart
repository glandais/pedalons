// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_match_flag.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteMatchFlag _$RouteMatchFlagFromJson(Map<String, dynamic> json) =>
    _RouteMatchFlag(
      kind: RouteMatchFlagKind.fromJson(json['kind'] as String),
      line: json['line'] as String,
      lengthM: (json['lengthM'] as num).toDouble(),
      addedM: (json['addedM'] as num?)?.toDouble(),
    );

Map<String, dynamic> _$RouteMatchFlagToJson(_RouteMatchFlag instance) =>
    <String, dynamic>{
      'kind': instance.kind.toJson(),
      'line': instance.line,
      'lengthM': instance.lengthM,
      'addedM': instance.addedM,
    };
