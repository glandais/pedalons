// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_event_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ChangeEventDto _$ChangeEventDtoFromJson(Map<String, dynamic> json) =>
    _ChangeEventDto(
      type: ChangeEventDtoTypeType.fromJson(json['type'] as String),
      id: json['id'] as String,
      natures: (json['natures'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      team: json['team'] as String?,
      slug: json['slug'] as String?,
      previousSlug: json['previousSlug'] as String?,
    );

Map<String, dynamic> _$ChangeEventDtoToJson(_ChangeEventDto instance) =>
    <String, dynamic>{
      'type': instance.type.toJson(),
      'id': instance.id,
      'natures': instance.natures,
      'team': instance.team,
      'slug': instance.slug,
      'previousSlug': instance.previousSlug,
    };
