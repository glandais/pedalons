// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_story_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideStoryRequest _$RideStoryRequestFromJson(Map<String, dynamic> json) =>
    _RideStoryRequest(
      turnout: json['turnout'] as String?,
      text: json['text'] as String?,
      expectedVersion: (json['expectedVersion'] as num?)?.toInt(),
    );

Map<String, dynamic> _$RideStoryRequestToJson(_RideStoryRequest instance) =>
    <String, dynamic>{
      'turnout': instance.turnout,
      'text': instance.text,
      'expectedVersion': instance.expectedVersion,
    };
