// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_message_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideMessageRequest _$RideMessageRequestFromJson(Map<String, dynamic> json) =>
    _RideMessageRequest(
      message: json['message'] as String,
      groupId: json['groupId'] as String?,
    );

Map<String, dynamic> _$RideMessageRequestToJson(_RideMessageRequest instance) =>
    <String, dynamic>{'message': instance.message, 'groupId': instance.groupId};
