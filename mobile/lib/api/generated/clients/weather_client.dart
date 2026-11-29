// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/point_weather_dto.dart';

part 'weather_client.g.dart';

@RestApi()
abstract class WeatherClient {
  factory WeatherClient(Dio dio, {String? baseUrl}) = _WeatherClient;

  /// Get the weather at a point and time.
  ///
  /// The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [at] - The instant (ISO 8601).
  ///
  /// [lat] - Latitude of the point.
  ///
  /// [lon] - Longitude of the point.
  @GET('/api/teams/{teamSlug}/weather/departure')
  Future<PointWeatherDto> getDepartureWeather({
    @Path('teamSlug') required String teamSlug,
    @Query('at') required String at,
    @Query('lat') required double lat,
    @Query('lon') required double lon,
  });
}
