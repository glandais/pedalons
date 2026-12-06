// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'publication_type.dart';

part 'route_in_use_usage_dto.freezed.dart';
part 'route_in_use_usage_dto.g.dart';

/// A ride or trip that still uses the route, deleted ones included
@Freezed()
abstract class RouteInUseUsageDto with _$RouteInUseUsageDto {
  const factory RouteInUseUsageDto({
    /// RIDE or TRIP; a stage is reported under its trip
    required String type,

    /// Ride or trip URL slug, in the route's team
    required String slug,

    /// Ride or trip name
    required String name,

    /// The ride, trip or stage is in the trash
    required bool deleted,

    /// Date and time of the ride or trip
    required String dateTime,

    /// Name of the stage when the reference is a trip stage
    String? stageName,
  }) = _RouteInUseUsageDto;

  factory RouteInUseUsageDto.fromJson(Map<String, Object?> json) =>
      _$RouteInUseUsageDtoFromJson(json);
}
