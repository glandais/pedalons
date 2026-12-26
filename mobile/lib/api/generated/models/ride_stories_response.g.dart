// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_stories_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideStoriesResponse _$RideStoriesResponseFromJson(Map<String, dynamic> json) =>
    _RideStoriesResponse(
      groups: (json['groups'] as List<dynamic>)
          .map((e) => RideGroupStoryDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$RideStoriesResponseToJson(
  _RideStoriesResponse instance,
) => <String, dynamic>{
  'groups': instance.groups.map((e) => e.toJson()).toList(),
};
