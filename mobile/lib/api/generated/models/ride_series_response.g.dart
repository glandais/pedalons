// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_series_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideSeriesResponse _$RideSeriesResponseFromJson(Map<String, dynamic> json) =>
    _RideSeriesResponse(
      rides: (json['rides'] as List<dynamic>)
          .map((e) => RideDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$RideSeriesResponseToJson(_RideSeriesResponse instance) =>
    <String, dynamic>{'rides': instance.rides.map((e) => e.toJson()).toList()};
