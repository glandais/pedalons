// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_story_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideStoryDto _$RideStoryDtoFromJson(Map<String, dynamic> json) =>
    _RideStoryDto(
      author: PublicUserDto.fromJson(json['author'] as Map<String, dynamic>),
      authorIsLeader: json['authorIsLeader'] as bool,
      canReport: json['canReport'] as bool,
      updatedAt: json['updatedAt'] as String,
      version: (json['version'] as num).toInt(),
      turnout: json['turnout'] as String?,
      text: json['text'] as String?,
    );

Map<String, dynamic> _$RideStoryDtoToJson(_RideStoryDto instance) =>
    <String, dynamic>{
      'author': instance.author.toJson(),
      'authorIsLeader': instance.authorIsLeader,
      'canReport': instance.canReport,
      'updatedAt': instance.updatedAt,
      'version': instance.version,
      'turnout': instance.turnout,
      'text': instance.text,
    };
