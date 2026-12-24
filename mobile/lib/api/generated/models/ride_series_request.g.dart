// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_series_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideSeriesRequest _$RideSeriesRequestFromJson(Map<String, dynamic> json) =>
    _RideSeriesRequest(
      dateTimes: (json['dateTimes'] as List<dynamic>)
          .map((e) => e as EventDateTime)
          .toList(),
      publication: json['publication'] == null
          ? null
          : RideSeriesPublication.fromJson(
              json['publication'] as Map<String, dynamic>,
            ),
    );

Map<String, dynamic> _$RideSeriesRequestToJson(_RideSeriesRequest instance) =>
    <String, dynamic>{
      'dateTimes': instance.dateTimes,
      'publication': instance.publication?.toJson(),
    };
