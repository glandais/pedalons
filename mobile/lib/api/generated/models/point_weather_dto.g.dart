// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'point_weather_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_PointWeatherDto _$PointWeatherDtoFromJson(Map<String, dynamic> json) =>
    _PointWeatherDto(
      departure: DepartureWeatherDto.fromJson(
        json['departure'] as Map<String, dynamic>,
      ),
      attribution: WeatherAttributionDto.fromJson(
        json['attribution'] as Map<String, dynamic>,
      ),
      availableFrom: json['availableFrom'] as String?,
    );

Map<String, dynamic> _$PointWeatherDtoToJson(_PointWeatherDto instance) =>
    <String, dynamic>{
      'departure': instance.departure.toJson(),
      'attribution': instance.attribution.toJson(),
      'availableFrom': instance.availableFrom,
    };
