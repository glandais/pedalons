// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_group_story_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideGroupStoryDto _$RideGroupStoryDtoFromJson(Map<String, dynamic> json) =>
    _RideGroupStoryDto(
      groupId: json['groupId'] as String,
      canEdit: json['canEdit'] as bool,
      story: json['story'] == null
          ? null
          : RideStoryDto.fromJson(json['story'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$RideGroupStoryDtoToJson(_RideGroupStoryDto instance) =>
    <String, dynamic>{
      'groupId': instance.groupId,
      'canEdit': instance.canEdit,
      'story': instance.story?.toJson(),
    };
