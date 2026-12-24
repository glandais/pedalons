// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_series_publication.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideSeriesPublication _$RideSeriesPublicationFromJson(
  Map<String, dynamic> json,
) => _RideSeriesPublication(
  daysBefore: (json['daysBefore'] as num).toInt(),
  time: json['time'] as String,
);

Map<String, dynamic> _$RideSeriesPublicationToJson(
  _RideSeriesPublication instance,
) => <String, dynamic>{
  'daysBefore': instance.daysBefore,
  'time': instance.time,
};
